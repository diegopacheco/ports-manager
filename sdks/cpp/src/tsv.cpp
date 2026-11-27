#include "tsv.hpp"

#include <charconv>
#include <cstdio>

namespace portsmanager {

namespace {

std::vector<std::string> split(const std::string& s, char sep) {
    std::vector<std::string> parts;
    std::string::size_type start = 0;
    while (true) {
        auto pos = s.find(sep, start);
        if (pos == std::string::npos) {
            parts.push_back(s.substr(start));
            return parts;
        }
        parts.push_back(s.substr(start, pos - start));
        start = pos + 1;
    }
}

std::vector<std::string> lines(const std::string& body) {
    auto all = split(body, '\n');
    if (all.back().empty()) all.pop_back();
    return all;
}

int integer(const std::string& s) {
    int value = 0;
    auto [end, ec] = std::from_chars(s.data(), s.data() + s.size(), value);
    if (s.empty() || ec != std::errc() || end != s.data() + s.size()) throw ParseError("not an integer: " + s);
    return value;
}

int port(const std::string& s) {
    int p = integer(s);
    if (p < 1 || p > 65535) throw ParseError("port out of range: " + s);
    return p;
}

std::optional<std::string> optional(const std::string& s) {
    if (s == "-") return std::nullopt;
    return s;
}

std::string text(const std::string& s) {
    return s == "-" ? "" : s;
}

PortEntry parse_line(const std::string& line) {
    auto f = split(line, '\t');
    if (f.size() != 9) throw ParseError("expected 9 fields, got " + std::to_string(f.size()) + ": " + line);
    if (f[6] != "host" && f[6] != "kind" && f[6] != "minikube") throw ParseError("unknown source: " + f[6]);
    auto pid = optional(f[3]);
    return PortEntry{
        port(f[0]),
        text(f[1]),
        text(f[2]),
        pid ? std::optional<int>(integer(*pid)) : std::nullopt,
        text(f[4]),
        text(f[5]),
        f[6],
        optional(f[7]),
        optional(f[8]),
    };
}

}

int validate_port(int p) {
    if (p < 1 || p > 65535) throw std::invalid_argument("port out of range 1..65535: " + std::to_string(p));
    return p;
}

std::vector<PortEntry> parse_ports(const std::string& body) {
    std::vector<PortEntry> entries;
    for (const auto& line : lines(body)) entries.push_back(parse_line(line));
    return entries;
}

Reservation parse_reservation(const std::string& body) {
    auto ls = lines(body);
    if (ls.size() != 1) throw ParseError("expected one reservation line, got " + std::to_string(ls.size()));
    auto f = split(ls[0], '\t');
    if (f.size() != 2) throw ParseError("expected 2 fields, got " + std::to_string(f.size()));
    return Reservation{port(f[0]), f[1]};
}

AppPort parse_app_port(const std::string& body) {
    auto ls = lines(body);
    if (ls.size() != 1) throw ParseError("expected one app port line, got " + std::to_string(ls.size()));
    auto f = split(ls[0], '\t');
    if (f.size() != 3) throw ParseError("expected 3 fields, got " + std::to_string(f.size()));
    return AppPort{port(f[0]), port(f[1]), f[2]};
}

std::string json_quote(const std::string& s) {
    std::string out = "\"";
    for (unsigned char c : s) {
        if (c == '"') {
            out += "\\\"";
        } else if (c == '\\') {
            out += "\\\\";
        } else if (c < 0x20) {
            char buf[7];
            std::snprintf(buf, sizeof buf, "\\u%04x", c);
            out += buf;
        } else {
            out += static_cast<char>(c);
        }
    }
    return out + "\"";
}

}
