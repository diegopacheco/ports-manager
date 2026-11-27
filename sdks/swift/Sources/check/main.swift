import Foundation
import PortsManager

do {
    let client = Client()
    print(try await client.listPorts().count)
    let reservation = try await client.nextFreePort("sdk-swift")
    print("reserved \(reservation.port)")
    _ = try await client.setProductionPort(reservation.port, 18080)
    print("resolved \(try await client.resolvePort("sdk-swift"))")
} catch {
    FileHandle.standardError.write(Data("check failed: \(error)\n".utf8))
    exit(1)
}
