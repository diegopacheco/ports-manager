package io.portsmanager

import kotlin.system.exitProcess

fun main() {
    try {
        val client = PortsManagerClient()
        println(client.listPorts().size)
        println("reserved ${client.nextFreePort("sdk-kotlin").port}")
    } catch (e: Exception) {
        System.err.println("check failed: ${e.message}")
        exitProcess(1)
    }
}
