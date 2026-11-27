// swift-tools-version:6.2
import PackageDescription

let package = Package(
    name: "PortsManager",
    platforms: [.macOS(.v13)],
    products: [
        .library(name: "PortsManager", targets: ["PortsManager"]),
        .executable(name: "check", targets: ["check"]),
    ],
    targets: [
        .target(name: "PortsManager"),
        .executableTarget(name: "check", dependencies: ["PortsManager"]),
        .testTarget(name: "PortsManagerTests", dependencies: ["PortsManager"]),
    ]
)
