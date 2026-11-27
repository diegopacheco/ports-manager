package io.portsmanager

final case class PortEntry(
    port: Int,
    protocol: String,
    address: String,
    pid: Option[Int],
    process: String,
    app: String,
    source: String,
    cluster: Option[String],
    namespace: Option[String]
)

final case class Reservation(port: Int, app: String)

final case class AppPort(port: Int, productionPort: Int, app: String)

final class ParseException(message: String) extends RuntimeException(message)

object Tsv:
  private val Sources = Set("host", "kind", "minikube")

  def validatePort(port: Int): Int =
    require(port >= 1 && port <= 65535, s"port out of range 1..65535: $port")
    port

  def parsePorts(body: String): List[PortEntry] = lines(body).map(parseLine)

  def parseReservation(body: String): Reservation =
    lines(body) match
      case List(line) =>
        val f = fields(line)
        if f.length != 2 then throw ParseException(s"expected 2 fields, got ${f.length}")
        Reservation(port(f(0)), f(1))
      case other => throw ParseException(s"expected one reservation line, got ${other.length}")

  def parseAppPort(body: String): AppPort =
    lines(body) match
      case List(line) =>
        val f = fields(line)
        if f.length != 3 then throw ParseException(s"expected 3 fields, got ${f.length}")
        AppPort(port(f(0)), port(f(1)), f(2))
      case other => throw ParseException(s"expected one app port line, got ${other.length}")

  private[portsmanager] def parseLine(line: String): PortEntry =
    val f = fields(line)
    if f.length != 9 then throw ParseException(s"expected 9 fields, got ${f.length}: $line")
    if !Sources.contains(f(6)) then throw ParseException(s"unknown source: ${f(6)}")
    PortEntry(
      port = port(f(0)),
      protocol = text(f(1)),
      address = text(f(2)),
      pid = optional(f(3)).map(integer),
      process = text(f(4)),
      app = text(f(5)),
      source = f(6),
      cluster = optional(f(7)),
      namespace = optional(f(8))
    )

  private def fields(line: String): Array[String] = line.split("\t", -1)

  private def lines(body: String): List[String] =
    val all = body.split("\n", -1).toList
    if all.last.isEmpty then all.init else all

  private def port(s: String): Int =
    val p = integer(s)
    if p < 1 || p > 65535 then throw ParseException(s"port out of range: $s")
    p

  private def integer(s: String): Int =
    s.toIntOption.getOrElse(throw ParseException(s"not an integer: $s"))

  private def optional(s: String): Option[String] = if s == "-" then None else Some(s)

  private def text(s: String): String = if s == "-" then "" else s

  private[portsmanager] def jsonQuote(s: String): String =
    val b = StringBuilder("\"")
    s.foreach {
      case '"'  => b.append("\\\"")
      case '\\' => b.append("\\\\")
      case c if c < ' ' => b.append(f"\\u${c.toInt}%04x")
      case c => b.append(c)
    }
    b.append('"').toString
