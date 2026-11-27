#include "client.hpp"

#include <exception>
#include <iostream>

int main() {
    try {
        portsmanager::Client client;
        std::cout << client.list_ports().size() << "\n";
        auto reservation = client.next_free_port("sdk-cpp");
        std::cout << "reserved " << reservation.port << "\n";
        client.set_production_port(reservation.port, 18080);
        std::cout << "resolved " << client.resolve_port("sdk-cpp") << "\n";
        return 0;
    } catch (const std::exception& e) {
        std::cerr << "check failed: " << e.what() << "\n";
        return 1;
    }
}
