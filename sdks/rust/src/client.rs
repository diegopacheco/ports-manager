use crate::types::{AppPort, ParseError, PortEntry, Reservation, is_production, parse_app_port, parse_entries, parse_reservation, validate_port};
use std::collections::hash_map::RandomState;
use std::fmt;
use std::hash::{BuildHasher, Hasher};
use std::io::{Read, Write};
use std::net::TcpStream;
use std::time::Duration;

const DEFAULT_URL: &str = "http://127.0.0.1:4747";

#[derive(Debug)]
pub enum Error {
    Http { status: u16, body: String },
    Parse(ParseError),
    Io(String),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Error::Http { status, body } => write!(f, "HTTP {status}: {body}"),
            Error::Parse(e) => write!(f, "{e}"),
            Error::Io(e) => write!(f, "io error: {e}"),
        }
    }
}

impl std::error::Error for Error {}

impl From<ParseError> for Error {
    fn from(e: ParseError) -> Self {
        Error::Parse(e)
    }
}

impl From<std::io::Error> for Error {
    fn from(e: std::io::Error) -> Self {
        Error::Io(e.to_string())
    }
}

pub struct Client {
    host: String,
    prefix: String,
    correlation_id: String,
}

impl Client {
    pub fn new(base_url: Option<&str>) -> Result<Self, Error> {
        let url = base_url.map(str::to_string).or_else(|| std::env::var("PM_URL").ok()).unwrap_or_else(|| DEFAULT_URL.to_string());
        let rest = url.strip_prefix("http://").ok_or_else(|| Error::Io(format!("only http:// urls are supported: {url}")))?;
        let (host, prefix) = rest.split_once('/').map(|(h, p)| (h, format!("/{}", p.trim_end_matches('/')))).unwrap_or((rest, String::new()));
        let host = if host.contains(':') { host.to_string() } else { format!("{host}:80") };
        Ok(Client { host, prefix: prefix.trim_end_matches('/').to_string(), correlation_id: correlation_id() })
    }

    pub fn list_ports(&self) -> Result<Vec<PortEntry>, Error> {
        Ok(parse_entries(&self.request("GET", "/v1/ports", None)?)?)
    }

    pub fn get_port(&self, port: i64) -> Result<Vec<PortEntry>, Error> {
        let port = validate_port(port)?;
        Ok(parse_entries(&self.request("GET", &format!("/v1/ports/{port}"), None)?)?)
    }

    pub fn get_app(&self, name: &str) -> Result<Vec<PortEntry>, Error> {
        Ok(parse_entries(&self.request("GET", &format!("/v1/apps/{}", encode(name)), None)?)?)
    }

    pub fn next_free_port(&self, app: &str) -> Result<Reservation, Error> {
        let payload = format!("{{\"app\":\"{}\"}}", json_escape(app));
        Ok(parse_reservation(&self.request("POST", "/v1/ports/next", Some(&payload))?)?)
    }

    pub fn set_production_port(&self, port: i64, production_port: i64) -> Result<AppPort, Error> {
        let port = validate_port(port)?;
        let payload = format!("{{\"productionPort\":{}}}", validate_port(production_port)?);
        Ok(parse_app_port(&self.request("PUT", &format!("/v1/registry/{port}/production"), Some(&payload))?)?)
    }

    pub fn resolve_port(&self, app: &str) -> Result<u16, Error> {
        let found = parse_app_port(&self.request("GET", &format!("/v1/apps/{}/port", encode(app)), None)?)?;
        Ok(if is_production(|name| std::env::var(name).ok()) { found.production_port } else { found.port })
    }

    fn request(&self, method: &str, path: &str, payload: Option<&str>) -> Result<String, Error> {
        let mut stream = TcpStream::connect(&self.host)?;
        stream.set_read_timeout(Some(Duration::from_secs(10)))?;
        let body = payload.unwrap_or("");
        let mut head = format!(
            "{method} {}{path}?format=tsv HTTP/1.1\r\nHost: {}\r\nX-Correlation-Id: {}\r\nConnection: close\r\nContent-Length: {}\r\n",
            self.prefix,
            self.host,
            self.correlation_id,
            body.len()
        );
        if payload.is_some() {
            head.push_str("Content-Type: application/json\r\n");
        }
        head.push_str("\r\n");
        stream.write_all(head.as_bytes())?;
        stream.write_all(body.as_bytes())?;
        let mut raw = Vec::new();
        stream.read_to_end(&mut raw)?;
        let (status, text) = parse_response(&raw)?;
        if (200..300).contains(&status) { Ok(text) } else { Err(Error::Http { status, body: text }) }
    }
}

fn parse_response(raw: &[u8]) -> Result<(u16, String), Error> {
    let split = raw.windows(4).position(|w| w == b"\r\n\r\n").ok_or_else(|| Error::Io("malformed HTTP response".into()))?;
    let head = String::from_utf8_lossy(&raw[..split]).to_string();
    let body = &raw[split + 4..];
    let status = head
        .lines()
        .next()
        .and_then(|l| l.split_whitespace().nth(1))
        .and_then(|s| s.parse::<u16>().ok())
        .ok_or_else(|| Error::Io("malformed HTTP status line".into()))?;
    let chunked = head.lines().any(|l| {
        let l = l.to_ascii_lowercase();
        l.starts_with("transfer-encoding:") && l.contains("chunked")
    });
    let body = if chunked { dechunk(body)? } else { body.to_vec() };
    Ok((status, String::from_utf8_lossy(&body).to_string()))
}

fn dechunk(mut data: &[u8]) -> Result<Vec<u8>, Error> {
    let bad = || Error::Io("malformed chunked body".into());
    let mut out = Vec::new();
    loop {
        let eol = data.windows(2).position(|w| w == b"\r\n").ok_or_else(bad)?;
        let size_text = String::from_utf8_lossy(&data[..eol]).to_string();
        let size = usize::from_str_radix(size_text.split(';').next().unwrap_or("").trim(), 16).map_err(|_| bad())?;
        data = &data[eol + 2..];
        if size == 0 {
            return Ok(out);
        }
        if data.len() < size + 2 {
            return Err(bad());
        }
        out.extend_from_slice(&data[..size]);
        data = &data[size + 2..];
    }
}

fn encode(value: &str) -> String {
    value
        .bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}

fn json_escape(value: &str) -> String {
    value
        .chars()
        .map(|c| match c {
            '"' => "\\\"".to_string(),
            '\\' => "\\\\".to_string(),
            c if (c as u32) < 0x20 => format!("\\u{:04x}", c as u32),
            c => c.to_string(),
        })
        .collect()
}

fn correlation_id() -> String {
    let a = RandomState::new().build_hasher().finish();
    let mut h = RandomState::new().build_hasher();
    h.write_u128(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0));
    let b = h.finish();
    format!("{:08x}-{:04x}-{:04x}-{:04x}-{:012x}", a >> 32, (a >> 16) & 0xffff, a & 0xffff, b >> 48, b & 0xffff_ffff_ffff)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_plain_and_chunked_responses() {
        let plain = b"HTTP/1.1 200 OK\r\nContent-Length: 9\r\n\r\n4100\tapp\n";
        assert_eq!(parse_response(plain).unwrap(), (200, "4100\tapp\n".to_string()));
        let chunked = b"HTTP/1.1 409 Conflict\r\nTransfer-Encoding: chunked\r\n\r\n5\r\n{\"err\r\n3\r\nor\"\r\n0\r\n\r\n";
        assert_eq!(parse_response(chunked).unwrap(), (409, "{\"error\"".to_string()));
    }

    #[test]
    fn get_port_rejects_invalid_port_without_network() {
        let client = Client::new(Some("http://127.0.0.1:1")).unwrap();
        assert!(matches!(client.get_port(0), Err(Error::Parse(_))));
        assert!(matches!(client.get_port(70000), Err(Error::Parse(_))));
    }

    #[test]
    fn set_production_port_validates_both_ports_without_network() {
        let client = Client::new(Some("http://127.0.0.1:1")).unwrap();
        assert!(matches!(client.set_production_port(0, 80), Err(Error::Parse(_))));
        assert!(matches!(client.set_production_port(80, 70000), Err(Error::Parse(_))));
    }

    #[test]
    fn encodes_path_and_json() {
        assert_eq!(encode("a b/c"), "a%20b%2Fc");
        assert_eq!(json_escape("a\"b"), "a\\\"b");
    }
}
