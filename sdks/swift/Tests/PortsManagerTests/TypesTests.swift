import Testing
@testable import PortsManager

let body = "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n"

@Test func parsesHostAndClusterLines() throws {
    #expect(try parseEntries(body) == [
        PortEntry(port: 5000, proto: "tcp", address: "*", pid: 698, process: "ControlCenter", app: "ControlCenter", source: "host", cluster: nil, namespace: nil),
        PortEntry(port: 30080, proto: "tcp", address: "10.96.0.5", pid: nil, process: "svc/NodePort", app: "web", source: "kind", cluster: "dev", namespace: "shop"),
    ])
}

@Test func dashMeansNilOnlyForOptionalFields() throws {
    let entry = try #require(try parseEntries("80\ttcp\t-\t-\t-\t-\tminikube\t-\t-\n").first)
    #expect(entry.pid == nil && entry.cluster == nil && entry.namespace == nil)
    #expect(entry.address == "-")
}

@Test func emptyBodyIsEmptyList() throws {
    #expect(try parseEntries("").isEmpty)
}

@Test(arguments: [
    "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\n",
    "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\textra\n",
    "abc\ttcp\t*\t698\tp\ta\thost\t-\t-\n",
    "80\ttcp\t*\tx1\tp\ta\thost\t-\t-\n",
    "80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n",
])
func malformedLinesAreRejected(line: String) {
    #expect(throws: ParseError.self) { try parseEntries(line) }
}

@Test func parsesReservation() throws {
    #expect(try parseReservation("4100\tsdk-swift\n") == Reservation(port: 4100, app: "sdk-swift"))
}

@Test(arguments: ["", "4100\n", "x\tapp\n", "1\ta\n2\tb\n"])
func malformedReservationIsRejected(body: String) {
    #expect(throws: ParseError.self) { try parseReservation(body) }
}

@Test func acceptsPortBounds() throws {
    #expect(try validatePort(1) == 1)
    #expect(try validatePort(65535) == 65535)
}

@Test(arguments: [0, -1, 65536])
func rejectsOutOfRangePorts(port: Int) {
    #expect(throws: InvalidPortError(port: port)) { try validatePort(port) }
}

@Test func getPortValidatesBeforeRequest() async {
    await #expect(throws: InvalidPortError(port: 0)) { try await Client(baseURL: "http://127.0.0.1:1").getPort(0) }
}
