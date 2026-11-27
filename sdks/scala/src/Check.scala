package io.portsmanager

object Check:
  def main(args: Array[String]): Unit =
    try
      val client = PortsManagerClient()
      println(client.listPorts().size)
      val reservation = client.nextFreePort("sdk-scala")
      println(s"reserved ${reservation.port}")
      client.setProductionPort(reservation.port, 18080)
      println(s"resolved ${client.resolvePort("sdk-scala")}")
    catch
      case e: Exception =>
        System.err.println(s"check failed: ${e.getMessage}")
        sys.exit(1)
