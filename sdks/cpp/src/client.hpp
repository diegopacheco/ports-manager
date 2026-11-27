#pragma once

#include "tsv.hpp"

#include <stdexcept>
#include <string>
#include <vector>

namespace portsmanager {

inline constexpr const char* default_url = "http://127.0.0.1:4747";

class PortsManagerError : public std::runtime_error {
public:
    PortsManagerError(int status, std::string body);
    int status() const { return status_; }
    const std::string& body() const { return body_; }

private:
    int status_;
    std::string body_;
};

class Client {
public:
    Client();
    explicit Client(const std::string& base_url);

    std::vector<PortEntry> list_ports() const;
    std::vector<PortEntry> get_port(int port) const;
    std::vector<PortEntry> get_app(const std::string& name) const;
    Reservation next_free_port(const std::string& app) const;
    const std::string& correlation_id() const { return correlation_id_; }

private:
    std::string host_;
    std::string port_;
    std::string correlation_id_;

    std::string request(const std::string& method, const std::string& path, const std::string& body) const;
};

}
