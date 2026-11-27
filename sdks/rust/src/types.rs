use std::fmt;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PortEntry {
    pub port: u16,
    pub protocol: String,
    pub address: String,
    pub pid: Option<u32>,
    pub process: String,
    pub app: String,
    pub source: String,
    pub cluster: Option<String>,
    pub namespace: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Reservation {
    pub port: u16,
    pub app: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppPort {
    pub port: u16,
    pub production_port: u16,
    pub app: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParseError(pub String);

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "parse error: {}", self.0)
    }
}

impl std::error::Error for ParseError {}

const SOURCES: [&str; 3] = ["host", "kind", "minikube"];

pub const PRODUCTION_VARS: [&str; 5] = ["ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV"];

const PRODUCTION_VALUES: [&str; 2] = ["prod", "production"];

pub fn is_production(lookup: impl Fn(&str) -> Option<String>) -> bool {
    PRODUCTION_VARS.iter().any(|name| lookup(name).is_some_and(|v| PRODUCTION_VALUES.contains(&v.trim().to_lowercase().as_str())))
}

pub fn validate_port(port: i64) -> Result<u16, ParseError> {
    if (1..=65535).contains(&port) {
        Ok(port as u16)
    } else {
        Err(ParseError(format!("port must be between 1 and 65535, got {port}")))
    }
}

pub fn parse_entries(body: &str) -> Result<Vec<PortEntry>, ParseError> {
    lines(body).map(parse_entry).collect()
}

pub fn parse_reservation(body: &str) -> Result<Reservation, ParseError> {
    let all: Vec<&str> = lines(body).collect();
    if all.len() != 1 {
        return Err(ParseError(format!("expected one reservation line, got {}", all.len())));
    }
    let f = fields(all[0], 2)?;
    Ok(Reservation { port: port(f[0])?, app: f[1].to_string() })
}

pub fn parse_app_port(body: &str) -> Result<AppPort, ParseError> {
    let all: Vec<&str> = lines(body).collect();
    if all.len() != 1 {
        return Err(ParseError(format!("expected one app port line, got {}", all.len())));
    }
    let f = fields(all[0], 3)?;
    Ok(AppPort { port: port(f[0])?, production_port: port(f[1])?, app: f[2].to_string() })
}

fn parse_entry(line: &str) -> Result<PortEntry, ParseError> {
    let f = fields(line, 9)?;
    if !SOURCES.contains(&f[6]) {
        return Err(ParseError(format!("unknown source: {}", f[6])));
    }
    let pid = match f[3] {
        "-" => None,
        raw => Some(raw.parse::<u32>().map_err(|_| ParseError(format!("pid is not an integer: {raw}")))?),
    };
    Ok(PortEntry {
        port: port(f[0])?,
        protocol: f[1].to_string(),
        address: f[2].to_string(),
        pid,
        process: f[4].to_string(),
        app: f[5].to_string(),
        source: f[6].to_string(),
        cluster: optional(f[7]),
        namespace: optional(f[8]),
    })
}

fn lines(body: &str) -> impl Iterator<Item = &str> {
    body.split('\n').filter(|l| !l.is_empty())
}

fn fields(line: &str, count: usize) -> Result<Vec<&str>, ParseError> {
    let f: Vec<&str> = line.split('\t').collect();
    if f.len() != count {
        return Err(ParseError(format!("expected {count} fields, got {}: {line:?}", f.len())));
    }
    Ok(f)
}

fn port(raw: &str) -> Result<u16, ParseError> {
    raw.parse::<u16>().map_err(|_| ParseError(format!("port is not an integer: {raw}")))
}

fn optional(raw: &str) -> Option<String> {
    (raw != "-").then(|| raw.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    const BODY: &str = "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n";

    #[test]
    fn parses_host_and_cluster_lines() {
        let got = parse_entries(BODY).unwrap();
        assert_eq!(got.len(), 2);
        assert_eq!(
            got[0],
            PortEntry {
                port: 5000,
                protocol: "tcp".into(),
                address: "*".into(),
                pid: Some(698),
                process: "ControlCenter".into(),
                app: "ControlCenter".into(),
                source: "host".into(),
                cluster: None,
                namespace: None,
            }
        );
        assert_eq!(
            got[1],
            PortEntry {
                port: 30080,
                protocol: "tcp".into(),
                address: "10.96.0.5".into(),
                pid: None,
                process: "svc/NodePort".into(),
                app: "web".into(),
                source: "kind".into(),
                cluster: Some("dev".into()),
                namespace: Some("shop".into()),
            }
        );
    }

    #[test]
    fn dash_means_none_only_for_optional_fields() {
        let e = &parse_entries("80\ttcp\t-\t-\t-\t-\tminikube\t-\t-\n").unwrap()[0];
        assert_eq!((e.pid, e.cluster.clone(), e.namespace.clone()), (None, None, None));
        assert_eq!(e.address, "-");
    }

    #[test]
    fn empty_body_is_empty_list() {
        assert_eq!(parse_entries("").unwrap(), vec![]);
    }

    #[test]
    fn malformed_lines_are_rejected() {
        for line in [
            "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\n",
            "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\textra\n",
            "abc\ttcp\t*\t698\tp\ta\thost\t-\t-\n",
            "80\ttcp\t*\tx1\tp\ta\thost\t-\t-\n",
            "80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n",
        ] {
            assert!(parse_entries(line).is_err(), "expected error for {line:?}");
        }
    }

    #[test]
    fn parses_reservation() {
        assert_eq!(parse_reservation("4100\tsdk-rust\n").unwrap(), Reservation { port: 4100, app: "sdk-rust".into() });
        for body in ["", "4100\n", "x\tapp\n", "1\ta\n2\tb\n"] {
            assert!(parse_reservation(body).is_err(), "expected error for {body:?}");
        }
    }

    #[test]
    fn parses_app_port() {
        assert_eq!(parse_app_port("4100\t8080\tsdk-rust\n").unwrap(), AppPort { port: 4100, production_port: 8080, app: "sdk-rust".into() });
        for body in ["", "4100\tsdk\n", "4100\tx\tsdk\n", "1\t2\ta\n3\t4\tb\n"] {
            assert!(parse_app_port(body).is_err(), "expected error for {body:?}");
        }
    }

    #[test]
    fn every_supported_variable_set_to_prod_or_production_means_production() {
        for name in PRODUCTION_VARS {
            for value in ["prod", "production", " PROD "] {
                assert!(is_production(|k| (k == name).then(|| value.to_string())), "{name}={value:?}");
            }
        }
    }

    #[test]
    fn other_values_and_variables_are_not_production() {
        for (name, value) in [("ENV", "staging"), ("ENV", "preprod"), ("NODE_ENV", "development"), ("PROD", "true")] {
            assert!(!is_production(|k| (k == name).then(|| value.to_string())), "{name}={value:?}");
        }
        assert!(!is_production(|_| None));
    }

    #[test]
    fn validates_port_range() {
        assert_eq!(validate_port(1), Ok(1));
        assert_eq!(validate_port(65535), Ok(65535));
        for p in [0, -1, 65536] {
            assert!(validate_port(p).is_err(), "port {p} should be invalid");
        }
    }
}
