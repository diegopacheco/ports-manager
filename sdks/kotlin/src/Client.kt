package io.portsmanager

import java.net.URI
import java.net.URLEncoder
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.util.UUID

const val DEFAULT_URL = "http://127.0.0.1:4747"

val PRODUCTION_VARS = listOf("ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV")

private val PRODUCTION_VALUES = setOf("prod", "production")

fun isProduction(getenv: (String) -> String?): Boolean =
    PRODUCTION_VARS.any { name -> getenv(name)?.trim()?.lowercase() in PRODUCTION_VALUES }

class PortsManagerException(val status: Int, val body: String) : RuntimeException("HTTP $status: $body")

class PortsManagerClient(baseUrl: String? = System.getenv("PM_URL")) {
    private val baseUrl = (baseUrl?.takeIf { it.isNotBlank() } ?: DEFAULT_URL).trimEnd('/')
    val correlationId: String = UUID.randomUUID().toString()
    private val http = HttpClient.newHttpClient()

    fun listPorts(): List<PortEntry> = parsePorts(send(get("/v1/ports?format=tsv")))

    fun getPort(port: Int): List<PortEntry> {
        validatePort(port)
        return parsePorts(send(get("/v1/ports/$port?format=tsv")))
    }

    fun getApp(name: String): List<PortEntry> = parsePorts(send(get("/v1/apps/${encode(name)}?format=tsv")))

    fun nextFreePort(app: String): Reservation {
        val request = request("/v1/ports/next?format=tsv")
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString("{\"app\":${jsonQuote(app)}}"))
            .build()
        return parseReservation(send(request))
    }

    fun setProductionPort(port: Int, productionPort: Int): AppPort {
        validatePort(port)
        validatePort(productionPort)
        val request = request("/v1/registry/$port/production?format=tsv")
            .header("Content-Type", "application/json")
            .PUT(HttpRequest.BodyPublishers.ofString("{\"productionPort\":$productionPort}"))
            .build()
        return parseAppPort(send(request))
    }

    fun resolvePort(app: String): Int {
        val found = parseAppPort(send(get("/v1/apps/${encode(app)}/port?format=tsv")))
        return if (isProduction(System::getenv)) found.productionPort else found.port
    }

    private fun get(path: String): HttpRequest = request(path).GET().build()

    private fun request(path: String): HttpRequest.Builder =
        HttpRequest.newBuilder(URI.create(baseUrl + path)).header("X-Correlation-Id", correlationId)

    private fun send(request: HttpRequest): String {
        val response = http.send(request, HttpResponse.BodyHandlers.ofString())
        if (response.statusCode() !in 200..299) throw PortsManagerException(response.statusCode(), response.body())
        return response.body()
    }

    private fun encode(s: String): String = URLEncoder.encode(s, Charsets.UTF_8).replace("+", "%20")
}
