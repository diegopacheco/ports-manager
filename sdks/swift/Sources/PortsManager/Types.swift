import Foundation

public struct PortEntry: Equatable, Sendable {
    public let port: Int
    public let proto: String
    public let address: String
    public let pid: Int?
    public let process: String
    public let app: String
    public let source: String
    public let cluster: String?
    public let namespace: String?
}

public struct Reservation: Equatable, Sendable {
    public let port: Int
    public let app: String
}

public struct AppPort: Equatable, Sendable {
    public let port: Int
    public let productionPort: Int
    public let app: String
}

public struct ParseError: Error, Equatable, CustomStringConvertible {
    public let reason: String
    public var description: String { "parse error: \(reason)" }
}

public struct InvalidPortError: Error, Equatable, CustomStringConvertible {
    public let port: Int
    public var description: String { "port must be between 1 and 65535, got \(port)" }
}

private let sources: Set<String> = ["host", "kind", "minikube"]

public let productionVars = ["ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV"]

private let productionValues: Set<String> = ["prod", "production"]

public func isProduction(_ env: [String: String]) -> Bool {
    productionVars.contains { name in
        env[name].map { productionValues.contains($0.trimmingCharacters(in: .whitespaces).lowercased()) } ?? false
    }
}

public func validatePort(_ port: Int) throws -> Int {
    guard (1...65535).contains(port) else { throw InvalidPortError(port: port) }
    return port
}

public func parseEntries(_ body: String) throws -> [PortEntry] {
    try lines(body).map(parseEntry)
}

public func parseReservation(_ body: String) throws -> Reservation {
    let all = lines(body)
    guard all.count == 1 else { throw ParseError(reason: "expected one reservation line, got \(all.count)") }
    let f = try fields(all[0], 2)
    return Reservation(port: try integer(f[0], "port"), app: f[1])
}

public func parseAppPort(_ body: String) throws -> AppPort {
    let all = lines(body)
    guard all.count == 1 else { throw ParseError(reason: "expected one app port line, got \(all.count)") }
    let f = try fields(all[0], 3)
    return AppPort(port: try integer(f[0], "port"), productionPort: try integer(f[1], "production port"), app: f[2])
}

private func parseEntry(_ line: String) throws -> PortEntry {
    let f = try fields(line, 9)
    guard sources.contains(f[6]) else { throw ParseError(reason: "unknown source: \(f[6])") }
    return PortEntry(
        port: try integer(f[0], "port"),
        proto: f[1],
        address: f[2],
        pid: f[3] == "-" ? nil : try integer(f[3], "pid"),
        process: f[4],
        app: f[5],
        source: f[6],
        cluster: optional(f[7]),
        namespace: optional(f[8])
    )
}

private func lines(_ body: String) -> [String] {
    body.split(separator: "\n", omittingEmptySubsequences: true).map(String.init)
}

private func fields(_ line: String, _ count: Int) throws -> [String] {
    let f = line.split(separator: "\t", omittingEmptySubsequences: false).map(String.init)
    guard f.count == count else { throw ParseError(reason: "expected \(count) fields, got \(f.count): \(line)") }
    return f
}

private func integer(_ value: String, _ name: String) throws -> Int {
    guard !value.isEmpty, value.allSatisfy(\.isASCII), value.allSatisfy(\.isNumber), let n = Int(value) else {
        throw ParseError(reason: "\(name) is not an integer: \(value)")
    }
    return n
}

private func optional(_ value: String) -> String? {
    value == "-" ? nil : value
}
