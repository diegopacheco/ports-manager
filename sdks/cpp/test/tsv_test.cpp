#include "../src/client.hpp"

#include <functional>
#include <iostream>
#include <stdexcept>

using namespace portsmanager;

namespace {

int failures = 0;

const std::string sample =
    "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n"
    "30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n";

void check(const std::string& name, bool ok) {
    std::cout << (ok ? "ok   " : "FAIL ") << name << "\n";
    if (!ok) failures++;
}

void fails(const std::string& name, const std::function<void()>& action) {
    try {
        action();
        failures++;
        std::cout << "FAIL " << name << ": expected an error\n";
    } catch (const ParseError&) {
        std::cout << "ok   " << name << "\n";
    } catch (const std::invalid_argument&) {
        std::cout << "ok   " << name << "\n";
    } catch (const std::exception& e) {
        failures++;
        std::cout << "FAIL " << name << ": wrong error " << e.what() << "\n";
    }
}

}

int main() {
    auto entries = parse_ports(sample);
    check("sample has two entries", entries.size() == 2);
    check("first entry", entries.at(0) == PortEntry{5000, "tcp", "*", 698, "ControlCenter", "ControlCenter", "host", std::nullopt, std::nullopt});
    check("second entry", entries.at(1) == PortEntry{30080, "tcp", "10.96.0.5", std::nullopt, "svc/NodePort", "web", "kind", "dev", "shop"});

    auto dashes = parse_ports("80\ttcp\t*\t-\tnginx\tnginx\tminikube\t-\t-\n").at(0);
    check("pid dash is empty", !dashes.pid.has_value());
    check("cluster dash is empty", !dashes.cluster.has_value());
    check("namespace dash is empty", !dashes.ns.has_value());

    check("empty body", parse_ports("").empty());

    fails("8 fields", [] { parse_ports("80\ttcp\t*\t1\tp\ta\thost\t-\n"); });
    fails("10 fields", [] { parse_ports("80\ttcp\t*\t1\tp\ta\thost\t-\t-\textra\n"); });
    fails("port abc", [] { parse_ports("abc\ttcp\t*\t1\tp\ta\thost\t-\t-\n"); });
    fails("pid x", [] { parse_ports("80\ttcp\t*\tx\tp\ta\thost\t-\t-\n"); });
    fails("source docker", [] { parse_ports("80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n"); });
    fails("blank line", [] { parse_ports("\n" + sample); });

    check("reservation", parse_reservation("4100\tsdk-cpp\n") == Reservation{4100, "sdk-cpp"});
    fails("reservation one field", [] { parse_reservation("4100\n"); });
    fails("reservation bad port", [] { parse_reservation("0\tapp\n"); });

    check("port 1 ok", validate_port(1) == 1);
    check("port 65535 ok", validate_port(65535) == 65535);
    fails("port 0", [] { validate_port(0); });
    fails("port 65536", [] { validate_port(65536); });
    fails("client rejects port 0 before any request", [] { Client("http://127.0.0.1:1").get_port(0); });

    check("json quote", json_quote("a\"b\\c") == "\"a\\\"b\\\\c\"");

    if (failures > 0) {
        std::cout << "FAILED " << failures << "\n";
        return 1;
    }
    std::cout << "ALL TESTS PASSED\n";
    return 0;
}
