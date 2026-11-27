import Foundation

public struct HTTPError: Error, Equatable, CustomStringConvertible {
    public let status: Int
    public let body: String
    public var description: String { "HTTP \(status): \(body)" }
}

public struct Client: Sendable {
    public let baseURL: String
    public let correlationId: String

    public init(baseURL: String? = nil) {
        let url = baseURL ?? ProcessInfo.processInfo.environment["PM_URL"] ?? "http://127.0.0.1:4747"
        self.baseURL = url.hasSuffix("/") ? String(url.dropLast()) : url
        self.correlationId = UUID().uuidString
    }

    public func listPorts() async throws -> [PortEntry] {
        try parseEntries(await request("GET", "/v1/ports"))
    }

    public func getPort(_ port: Int) async throws -> [PortEntry] {
        try parseEntries(await request("GET", "/v1/ports/\(try validatePort(port))"))
    }

    public func getApp(_ name: String) async throws -> [PortEntry] {
        try parseEntries(await request("GET", "/v1/apps/\(encoded(name))"))
    }

    public func nextFreePort(_ app: String) async throws -> Reservation {
        let body = try JSONSerialization.data(withJSONObject: ["app": app])
        return try parseReservation(await request("POST", "/v1/ports/next", body))
    }

    public func setProductionPort(_ port: Int, _ productionPort: Int) async throws -> AppPort {
        let path = "/v1/registry/\(try validatePort(port))/production"
        let body = try JSONSerialization.data(withJSONObject: ["productionPort": try validatePort(productionPort)])
        return try parseAppPort(await request("PUT", path, body))
    }

    public func resolvePort(_ app: String) async throws -> Int {
        let found = try parseAppPort(await request("GET", "/v1/apps/\(encoded(app))/port"))
        return isProduction(ProcessInfo.processInfo.environment) ? found.productionPort : found.port
    }

    private func encoded(_ name: String) -> String {
        name.addingPercentEncoding(withAllowedCharacters: .alphanumerics.union(CharacterSet(charactersIn: "-._~"))) ?? name
    }

    private func request(_ method: String, _ path: String, _ body: Data? = nil) async throws -> String {
        guard let url = URL(string: "\(baseURL)\(path)?format=tsv") else { throw URLError(.badURL) }
        var req = URLRequest(url: url, timeoutInterval: 10)
        req.httpMethod = method
        req.setValue(correlationId, forHTTPHeaderField: "X-Correlation-Id")
        if let body {
            req.httpBody = body
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        let (data, response) = try await URLSession.shared.data(for: req)
        let text = String(decoding: data, as: UTF8.self)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200...299).contains(status) else { throw HTTPError(status: status, body: text) }
        return text
    }
}
