#include "client.hpp"

#include <netdb.h>
#include <sys/socket.h>
#include <unistd.h>

#include <cctype>
#include <cstdio>
#include <cstdlib>
#include <random>

namespace portsmanager {

namespace {

std::string random_id() {
    std::random_device rd;
    std::uniform_int_distribution<int> hex(0, 15);
    std::string id = "xxxxxxxx-xxxx-4xxx-xxxx-xxxxxxxxxxxx";
    for (auto& c : id) {
        if (c == 'x') c = "0123456789abcdef"[hex(rd)];
    }
    return id;
}

std::string env_or_default() {
    const char* v = std::getenv("PM_URL");
    return v && *v ? v : default_url;
}

std::string encode(const std::string& s) {
    std::string out;
    for (unsigned char c : s) {
        if (std::isalnum(c) || c == '-' || c == '_' || c == '.' || c == '~') {
            out += static_cast<char>(c);
        } else {
            char buf[4];
            std::snprintf(buf, sizeof buf, "%%%02X", c);
            out += buf;
        }
    }
    return out;
}

class Socket {
public:
    Socket(const std::string& host, const std::string& port) {
        addrinfo hints{};
        hints.ai_family = AF_UNSPEC;
        hints.ai_socktype = SOCK_STREAM;
        addrinfo* res = nullptr;
        if (getaddrinfo(host.c_str(), port.c_str(), &hints, &res) != 0) throw std::runtime_error("cannot resolve " + host);
        for (auto* ai = res; ai && fd_ < 0; ai = ai->ai_next) {
            int fd = socket(ai->ai_family, ai->ai_socktype, ai->ai_protocol);
            if (fd < 0) continue;
            if (connect(fd, ai->ai_addr, ai->ai_addrlen) == 0) {
                fd_ = fd;
            } else {
                close(fd);
            }
        }
        freeaddrinfo(res);
        if (fd_ < 0) throw std::runtime_error("cannot connect to " + host + ":" + port);
    }

    ~Socket() { close(fd_); }

    Socket(const Socket&) = delete;
    Socket& operator=(const Socket&) = delete;

    void write_all(const std::string& data) const {
        std::size_t sent = 0;
        while (sent < data.size()) {
            auto n = send(fd_, data.data() + sent, data.size() - sent, 0);
            if (n <= 0) throw std::runtime_error("send failed");
            sent += static_cast<std::size_t>(n);
        }
    }

    std::string read_all() const {
        std::string out;
        char buf[4096];
        while (true) {
            auto n = recv(fd_, buf, sizeof buf, 0);
            if (n < 0) throw std::runtime_error("recv failed");
            if (n == 0) return out;
            out.append(buf, static_cast<std::size_t>(n));
        }
    }

private:
    int fd_ = -1;
};

std::string lower(std::string s) {
    for (auto& c : s) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return s;
}

std::string trim(const std::string& s) {
    auto start = s.find_first_not_of(" \t\r\n");
    if (start == std::string::npos) return "";
    return s.substr(start, s.find_last_not_of(" \t\r\n") - start + 1);
}

std::string dechunk(const std::string& raw) {
    std::string out;
    std::size_t pos = 0;
    while (true) {
        auto eol = raw.find("\r\n", pos);
        if (eol == std::string::npos) throw std::runtime_error("bad chunked body");
        auto size = std::stoul(raw.substr(pos, eol - pos), nullptr, 16);
        if (size == 0) return out;
        out += raw.substr(eol + 2, size);
        pos = eol + 2 + size + 2;
    }
}

}

bool is_production(const std::function<const char*(const char*)>& getenv) {
    for (const char* name : production_vars) {
        const char* v = getenv(name);
        if (!v) continue;
        auto value = lower(trim(v));
        if (value == "prod" || value == "production") return true;
    }
    return false;
}

PortsManagerError::PortsManagerError(int status, std::string body)
    : std::runtime_error("HTTP " + std::to_string(status) + ": " + body), status_(status), body_(std::move(body)) {}

Client::Client() : Client(env_or_default()) {}

Client::Client(const std::string& base_url) : correlation_id_(random_id()) {
    const std::string scheme = "http://";
    if (base_url.rfind(scheme, 0) != 0) throw std::invalid_argument("only http:// urls are supported: " + base_url);
    auto authority = base_url.substr(scheme.size());
    authority = authority.substr(0, authority.find('/'));
    auto colon = authority.rfind(':');
    host_ = colon == std::string::npos ? authority : authority.substr(0, colon);
    port_ = colon == std::string::npos ? "80" : authority.substr(colon + 1);
}

std::vector<PortEntry> Client::list_ports() const {
    return parse_ports(request("GET", "/v1/ports?format=tsv", ""));
}

std::vector<PortEntry> Client::get_port(int port) const {
    validate_port(port);
    return parse_ports(request("GET", "/v1/ports/" + std::to_string(port) + "?format=tsv", ""));
}

std::vector<PortEntry> Client::get_app(const std::string& name) const {
    return parse_ports(request("GET", "/v1/apps/" + encode(name) + "?format=tsv", ""));
}

Reservation Client::next_free_port(const std::string& app) const {
    return parse_reservation(request("POST", "/v1/ports/next?format=tsv", "{\"app\":" + json_quote(app) + "}"));
}

AppPort Client::set_production_port(int port, int production_port) const {
    validate_port(port);
    validate_port(production_port);
    auto body = "{\"productionPort\":" + std::to_string(production_port) + "}";
    return parse_app_port(request("PUT", "/v1/registry/" + std::to_string(port) + "/production?format=tsv", body));
}

int Client::resolve_port(const std::string& app) const {
    auto found = parse_app_port(request("GET", "/v1/apps/" + encode(app) + "/port?format=tsv", ""));
    return is_production([](const char* name) { return std::getenv(name); }) ? found.production_port : found.port;
}

std::string Client::request(const std::string& method, const std::string& path, const std::string& body) const {
    std::string req = method + " " + path + " HTTP/1.1\r\n";
    req += "Host: " + host_ + ":" + port_ + "\r\n";
    req += "X-Correlation-Id: " + correlation_id_ + "\r\n";
    req += "Connection: close\r\n";
    if (!body.empty()) {
        req += "Content-Type: application/json\r\n";
        req += "Content-Length: " + std::to_string(body.size()) + "\r\n";
    }
    req += "\r\n" + body;

    Socket socket(host_, port_);
    socket.write_all(req);
    auto raw = socket.read_all();

    auto head_end = raw.find("\r\n\r\n");
    if (head_end == std::string::npos || raw.size() < 12) throw std::runtime_error("malformed HTTP response");
    auto head = lower(raw.substr(0, head_end));
    auto payload = raw.substr(head_end + 4);
    int status = std::stoi(raw.substr(9, 3));
    if (head.find("transfer-encoding: chunked") != std::string::npos) payload = dechunk(payload);
    if (status < 200 || status > 299) throw PortsManagerError(status, payload);
    return payload;
}

}
