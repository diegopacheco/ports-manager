package io.portsmanager

data class PortEntry(
    val port: Int,
    val protocol: String,
    val address: String,
    val pid: Int?,
    val process: String,
    val app: String,
    val source: String,
    val cluster: String?,
    val namespace: String?,
)

data class Reservation(val port: Int, val app: String)

data class AppPort(val port: Int, val productionPort: Int, val app: String)

class ParseException(message: String) : RuntimeException(message)

private val SOURCES = setOf("host", "kind", "minikube")

fun validatePort(port: Int): Int {
    require(port in 1..65535) { "port out of range 1..65535: $port" }
    return port
}

fun parsePorts(body: String): List<PortEntry> = lines(body).map(::parseLine)

fun parseReservation(body: String): Reservation {
    val lines = lines(body)
    if (lines.size != 1) throw ParseException("expected one reservation line, got ${lines.size}")
    val f = lines[0].split("\t")
    if (f.size != 2) throw ParseException("expected 2 fields, got ${f.size}")
    return Reservation(port(f[0]), f[1])
}

fun parseAppPort(body: String): AppPort {
    val lines = lines(body)
    if (lines.size != 1) throw ParseException("expected one app port line, got ${lines.size}")
    val f = lines[0].split("\t")
    if (f.size != 3) throw ParseException("expected 3 fields, got ${f.size}")
    return AppPort(port(f[0]), port(f[1]), f[2])
}

internal fun parseLine(line: String): PortEntry {
    val f = line.split("\t")
    if (f.size != 9) throw ParseException("expected 9 fields, got ${f.size}: $line")
    if (f[6] !in SOURCES) throw ParseException("unknown source: ${f[6]}")
    return PortEntry(
        port = port(f[0]),
        protocol = text(f[1]),
        address = text(f[2]),
        pid = optional(f[3])?.let(::integer),
        process = text(f[4]),
        app = text(f[5]),
        source = f[6],
        cluster = optional(f[7]),
        namespace = optional(f[8]),
    )
}

private fun lines(body: String): List<String> {
    val lines = body.split("\n")
    return if (lines.last().isEmpty()) lines.dropLast(1) else lines
}

private fun port(s: String): Int {
    val p = integer(s)
    if (p !in 1..65535) throw ParseException("port out of range: $s")
    return p
}

private fun integer(s: String): Int = s.toIntOrNull() ?: throw ParseException("not an integer: $s")

private fun optional(s: String): String? = if (s == "-") null else s

private fun text(s: String): String = if (s == "-") "" else s

internal fun jsonQuote(s: String): String = buildString {
    append('"')
    for (c in s) {
        when {
            c == '"' -> append("\\\"")
            c == '\\' -> append("\\\\")
            c < ' ' -> append("\\u%04x".format(c.code))
            else -> append(c)
        }
    }
    append('"')
}
