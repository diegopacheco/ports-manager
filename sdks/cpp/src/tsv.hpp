#pragma once

#include <optional>
#include <stdexcept>
#include <string>
#include <vector>

namespace portsmanager {

struct PortEntry {
    int port;
    std::string protocol;
    std::string address;
    std::optional<int> pid;
    std::string process;
    std::string app;
    std::string source;
    std::optional<std::string> cluster;
    std::optional<std::string> ns;

    bool operator==(const PortEntry&) const = default;
};

struct Reservation {
    int port;
    std::string app;

    bool operator==(const Reservation&) const = default;
};

struct AppPort {
    int port;
    int production_port;
    std::string app;

    bool operator==(const AppPort&) const = default;
};

class ParseError : public std::runtime_error {
public:
    using std::runtime_error::runtime_error;
};

int validate_port(int port);
std::vector<PortEntry> parse_ports(const std::string& body);
Reservation parse_reservation(const std::string& body);
AppPort parse_app_port(const std::string& body);
std::string json_quote(const std::string& s);

}
