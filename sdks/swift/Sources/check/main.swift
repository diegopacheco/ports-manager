import Foundation
import PortsManager

do {
    let client = Client()
    print(try await client.listPorts().count)
    print("reserved \(try await client.nextFreePort("sdk-swift").port)")
} catch {
    FileHandle.standardError.write(Data("check failed: \(error)\n".utf8))
    exit(1)
}
