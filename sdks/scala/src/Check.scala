package io.portsmanager

object Check:
  def main(args: Array[String]): Unit =
    try
      val client = PortsManagerClient()
      println(client.listPorts().size)
      println(s"reserved ${client.nextFreePort("sdk-scala").port}")
    catch
      case e: Exception =>
        System.err.println(s"check failed: ${e.getMessage}")
        sys.exit(1)
