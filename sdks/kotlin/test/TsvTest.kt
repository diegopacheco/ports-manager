package io.portsmanager

import kotlin.system.exitProcess

private var failures = 0

private const val SAMPLE =
    "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n" +
        "30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n"

private fun check(name: String, actual: Any?, expected: Any?) {
    if (actual == expected) {
        println("ok   $name")
    } else {
        failures++
        println("FAIL $name: expected $expected got $actual")
    }
}

private fun fails(name: String, action: () -> Unit) {
    try {
        action()
        failures++
        println("FAIL $name: expected an error")
    } catch (e: ParseException) {
        println("ok   $name")
    } catch (e: IllegalArgumentException) {
        println("ok   $name")
    } catch (e: Exception) {
        failures++
        println("FAIL $name: wrong error $e")
    }
}

fun main() {
    val sample = parsePorts(SAMPLE)
    check("sample has two entries", sample.size, 2)
    check("first entry", sample[0], PortEntry(5000, "tcp", "*", 698, "ControlCenter", "ControlCenter", "host", null, null))
    check("second entry", sample[1], PortEntry(30080, "tcp", "10.96.0.5", null, "svc/NodePort", "web", "kind", "dev", "shop"))

    val dashes = parsePorts("80\ttcp\t*\t-\tnginx\tnginx\tminikube\t-\t-\n").first()
    check("pid dash is null", dashes.pid, null)
    check("cluster dash is null", dashes.cluster, null)
    check("namespace dash is null", dashes.namespace, null)

    check("empty body", parsePorts("").size, 0)

    fails("8 fields") { parsePorts("80\ttcp\t*\t1\tp\ta\thost\t-\n") }
    fails("10 fields") { parsePorts("80\ttcp\t*\t1\tp\ta\thost\t-\t-\textra\n") }
    fails("port abc") { parsePorts("abc\ttcp\t*\t1\tp\ta\thost\t-\t-\n") }
    fails("pid x") { parsePorts("80\ttcp\t*\tx\tp\ta\thost\t-\t-\n") }
    fails("source docker") { parsePorts("80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n") }
    fails("blank line") { parsePorts("\n" + SAMPLE) }

    check("reservation", parseReservation("4100\tsdk-kotlin\n"), Reservation(4100, "sdk-kotlin"))
    fails("reservation one field") { parseReservation("4100\n") }
    fails("reservation bad port") { parseReservation("0\tapp\n") }

    check("port 1 ok", validatePort(1), 1)
    check("port 65535 ok", validatePort(65535), 65535)
    fails("port 0") { validatePort(0) }
    fails("port 65536") { validatePort(65536) }
    fails("client rejects port 0 before any request") { PortsManagerClient("http://127.0.0.1:1").getPort(0) }

    check("json quote", jsonQuote("a\"b\\c"), "\"a\\\"b\\\\c\"")

    check("app port", parseAppPort("4100\t8080\tsdk-kotlin\n"), AppPort(4100, 8080, "sdk-kotlin"))
    fails("app port two fields") { parseAppPort("4100\tsdk\n") }
    fails("app port bad production port") { parseAppPort("4100\tx\tsdk\n") }
    fails("app port two lines") { parseAppPort("1\t2\ta\n3\t4\tb\n") }
    fails("app port empty") { parseAppPort("") }

    for (name in PRODUCTION_VARS) {
        for (value in listOf("prod", "production", " PROD ")) {
            check("$name=$value is production", isProduction { if (it == name) value else null }, true)
        }
    }
    for (env in listOf(mapOf(), mapOf("ENV" to "staging"), mapOf("ENV" to "preprod"), mapOf("NODE_ENV" to "development"), mapOf("PROD" to "true"))) {
        check("$env is not production", isProduction { env[it] }, false)
    }
    fails("set production port 0") { PortsManagerClient("http://127.0.0.1:1").setProductionPort(0, 80) }
    fails("set production port 70000") { PortsManagerClient("http://127.0.0.1:1").setProductionPort(80, 70000) }

    if (failures > 0) {
        println("FAILED $failures")
        exitProcess(1)
    }
    println("ALL TESTS PASSED")
}
