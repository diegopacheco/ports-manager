package io.portsmanager

import java.net.URI
import java.net.URLEncoder
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.nio.charset.StandardCharsets
import java.util.UUID

final class PortsManagerException(val status: Int, val body: String) extends RuntimeException(s"HTTP $status: $body")

final class PortsManagerClient(baseUrl: String = sys.env.getOrElse("PM_URL", PortsManagerClient.DefaultUrl)):
  private val base = Option(baseUrl).filter(_.nonEmpty).getOrElse(PortsManagerClient.DefaultUrl).stripSuffix("/")
  val correlationId: String = UUID.randomUUID().toString
  private val http = HttpClient.newHttpClient()

  def listPorts(): List[PortEntry] = Tsv.parsePorts(send(get("/v1/ports?format=tsv")))

  def getPort(port: Int): List[PortEntry] =
    Tsv.validatePort(port)
    Tsv.parsePorts(send(get(s"/v1/ports/$port?format=tsv")))

  def getApp(name: String): List[PortEntry] = Tsv.parsePorts(send(get(s"/v1/apps/${encode(name)}?format=tsv")))

  def nextFreePort(app: String): Reservation =
    val request = builder("/v1/ports/next?format=tsv")
      .header("Content-Type", "application/json")
      .POST(HttpRequest.BodyPublishers.ofString(s"{\"app\":${Tsv.jsonQuote(app)}}"))
      .build()
    Tsv.parseReservation(send(request))

  def setProductionPort(port: Int, productionPort: Int): AppPort =
    Tsv.validatePort(port)
    Tsv.validatePort(productionPort)
    val request = builder(s"/v1/registry/$port/production?format=tsv")
      .header("Content-Type", "application/json")
      .PUT(HttpRequest.BodyPublishers.ofString(s"{\"productionPort\":$productionPort}"))
      .build()
    Tsv.parseAppPort(send(request))

  def resolvePort(app: String): Int =
    val found = Tsv.parseAppPort(send(get(s"/v1/apps/${encode(app)}/port?format=tsv")))
    if PortsManagerClient.isProduction(sys.env.get) then found.productionPort else found.port

  private def get(path: String): HttpRequest = builder(path).GET().build()

  private def builder(path: String): HttpRequest.Builder =
    HttpRequest.newBuilder(URI.create(base + path)).header("X-Correlation-Id", correlationId)

  private def send(request: HttpRequest): String =
    val response = http.send(request, HttpResponse.BodyHandlers.ofString())
    if response.statusCode() < 200 || response.statusCode() > 299 then
      throw PortsManagerException(response.statusCode(), response.body())
    response.body()

  private def encode(s: String): String = URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20")

object PortsManagerClient:
  val DefaultUrl = "http://127.0.0.1:4747"
  val ProductionVars: List[String] = List("ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV")
  private val ProductionValues = Set("prod", "production")

  def isProduction(getenv: String => Option[String]): Boolean =
    ProductionVars.exists(name => getenv(name).exists(v => ProductionValues.contains(v.trim.toLowerCase)))
