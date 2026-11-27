package io.portsmanager;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.function.Function;

public final class PortsManagerClient {
    public static final String DEFAULT_URL = "http://127.0.0.1:4747";
    public static final List<String> PRODUCTION_VARS = List.of("ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV");
    private static final List<String> PRODUCTION_VALUES = List.of("prod", "production");

    private final String baseUrl;
    private final String correlationId = UUID.randomUUID().toString();
    private final HttpClient http = HttpClient.newHttpClient();

    public PortsManagerClient() {
        this(System.getenv("PM_URL"));
    }

    public PortsManagerClient(String baseUrl) {
        String url = baseUrl == null || baseUrl.isBlank() ? DEFAULT_URL : baseUrl;
        this.baseUrl = url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    public List<PortEntry> listPorts() throws IOException, InterruptedException {
        return Tsv.parsePorts(send(get("/v1/ports?format=tsv")));
    }

    public List<PortEntry> getPort(int port) throws IOException, InterruptedException {
        Tsv.validatePort(port);
        return Tsv.parsePorts(send(get("/v1/ports/" + port + "?format=tsv")));
    }

    public List<PortEntry> getApp(String name) throws IOException, InterruptedException {
        return Tsv.parsePorts(send(get("/v1/apps/" + encode(name) + "?format=tsv")));
    }

    public Reservation nextFreePort(String app) throws IOException, InterruptedException {
        HttpRequest request = request("/v1/ports/next?format=tsv")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"app\":" + Json.quote(app) + "}"))
                .build();
        return Tsv.parseReservation(send(request));
    }

    public AppPort setProductionPort(int port, int productionPort) throws IOException, InterruptedException {
        Tsv.validatePort(port);
        Tsv.validatePort(productionPort);
        HttpRequest request = request("/v1/registry/" + port + "/production?format=tsv")
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString("{\"productionPort\":" + productionPort + "}"))
                .build();
        return Tsv.parseAppPort(send(request));
    }

    public int resolvePort(String app) throws IOException, InterruptedException {
        AppPort found = Tsv.parseAppPort(send(get("/v1/apps/" + encode(app) + "/port?format=tsv")));
        return isProduction(System::getenv) ? found.productionPort() : found.port();
    }

    public static boolean isProduction(Function<String, String> getenv) {
        for (String name : PRODUCTION_VARS) {
            String value = getenv.apply(name);
            if (value != null && PRODUCTION_VALUES.contains(value.strip().toLowerCase(Locale.ROOT))) {
                return true;
            }
        }
        return false;
    }

    public String correlationId() {
        return correlationId;
    }

    private HttpRequest get(String path) {
        return request(path).GET().build();
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create(baseUrl + path)).header("X-Correlation-Id", correlationId);
    }

    private String send(HttpRequest request) throws IOException, InterruptedException {
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() > 299) {
            throw new PortsManagerException(response.statusCode(), response.body());
        }
        return response.body();
    }

    private static String encode(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
