#include "client.hpp"

#include <exception>
#include <iostream>

int main() {
    try {
        portsmanager::Client client;
        std::cout << client.list_ports().size() << "\n";
        std::cout << "reserved " << client.next_free_port("sdk-cpp").port << "\n";
        return 0;
    } catch (const std::exception& e) {
        std::cerr << "check failed: " << e.what() << "\n";
        return 1;
    }
}
