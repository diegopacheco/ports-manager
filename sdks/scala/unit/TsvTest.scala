package io.portsmanager

object TsvTest:
  private var failures = 0

  private val Sample =
    "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n" +
      "30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n"

  private def check(name: String, actual: Any, expected: Any): Unit =
    if actual == expected then println(s"ok   $name")
    else
      failures += 1
      println(s"FAIL $name: expected $expected got $actual")

  private def fails(name: String)(action: => Any): Unit =
    try
      action
      failures += 1
      println(s"FAIL $name: expected an error")
    catch
      case _: ParseException | _: IllegalArgumentException => println(s"ok   $name")
      case e: Exception =>
        failures += 1
        println(s"FAIL $name: wrong error $e")

  def main(args: Array[String]): Unit =
    val sample = Tsv.parsePorts(Sample)
    check("sample has two entries", sample.size, 2)
    check("first entry", sample(0), PortEntry(5000, "tcp", "*", Some(698), "ControlCenter", "ControlCenter", "host", None, None))
    check("second entry", sample(1), PortEntry(30080, "tcp", "10.96.0.5", None, "svc/NodePort", "web", "kind", Some("dev"), Some("shop")))

    val dashes = Tsv.parsePorts("80\ttcp\t*\t-\tnginx\tnginx\tminikube\t-\t-\n").head
    check("pid dash is None", dashes.pid, None)
    check("cluster dash is None", dashes.cluster, None)
    check("namespace dash is None", dashes.namespace, None)

    check("empty body", Tsv.parsePorts("").size, 0)

    fails("8 fields")(Tsv.parsePorts("80\ttcp\t*\t1\tp\ta\thost\t-\n"))
    fails("10 fields")(Tsv.parsePorts("80\ttcp\t*\t1\tp\ta\thost\t-\t-\textra\n"))
    fails("port abc")(Tsv.parsePorts("abc\ttcp\t*\t1\tp\ta\thost\t-\t-\n"))
    fails("pid x")(Tsv.parsePorts("80\ttcp\t*\tx\tp\ta\thost\t-\t-\n"))
    fails("source docker")(Tsv.parsePorts("80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n"))
    fails("blank line")(Tsv.parsePorts("\n" + Sample))

    check("reservation", Tsv.parseReservation("4100\tsdk-scala\n"), Reservation(4100, "sdk-scala"))
    fails("reservation one field")(Tsv.parseReservation("4100\n"))
    fails("reservation bad port")(Tsv.parseReservation("0\tapp\n"))

    check("port 1 ok", Tsv.validatePort(1), 1)
    check("port 65535 ok", Tsv.validatePort(65535), 65535)
    fails("port 0")(Tsv.validatePort(0))
    fails("port 65536")(Tsv.validatePort(65536))
    fails("client rejects port 0 before any request")(PortsManagerClient("http://127.0.0.1:1").getPort(0))

    check("json quote", Tsv.jsonQuote("a\"b\\c"), "\"a\\\"b\\\\c\"")

    check("app port", Tsv.parseAppPort("4100\t8080\tsdk-scala\n"), AppPort(4100, 8080, "sdk-scala"))
    fails("app port two fields")(Tsv.parseAppPort("4100\tsdk\n"))
    fails("app port bad production port")(Tsv.parseAppPort("4100\tx\tsdk\n"))
    fails("app port two lines")(Tsv.parseAppPort("1\t2\ta\n3\t4\tb\n"))
    fails("app port empty")(Tsv.parseAppPort(""))

    for name <- PortsManagerClient.ProductionVars; value <- List("prod", "production", " PROD ") do
      check(s"$name=$value is production", PortsManagerClient.isProduction(k => Option.when(k == name)(value)), true)
    for env <- List(Map.empty[String, String], Map("ENV" -> "staging"), Map("ENV" -> "preprod"), Map("NODE_ENV" -> "development"), Map("PROD" -> "true")) do
      check(s"$env is not production", PortsManagerClient.isProduction(env.get), false)
    fails("set production port 0")(PortsManagerClient("http://127.0.0.1:1").setProductionPort(0, 80))
    fails("set production port 70000")(PortsManagerClient("http://127.0.0.1:1").setProductionPort(80, 70000))

    if failures > 0 then
      println(s"FAILED $failures")
      sys.exit(1)
    println("ALL TESTS PASSED")
