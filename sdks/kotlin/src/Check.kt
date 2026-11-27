package io.portsmanager

import kotlin.system.exitProcess

fun main() {
    try {
        val client = PortsManagerClient()
        println(client.listPorts().size)
        val reservation = client.nextFreePort("sdk-kotlin")
        println("reserved ${reservation.port}")
        client.setProductionPort(reservation.port, 18080)
        println("resolved ${client.resolvePort("sdk-kotlin")}")
    } catch (e: Exception) {
        System.err.println("check failed: ${e.message}")
        exitProcess(1)
    }
}
