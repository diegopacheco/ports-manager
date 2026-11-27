package io.portsmanager;

public class PortsManagerException extends RuntimeException {
    private final int status;
    private final String body;

    public PortsManagerException(int status, String body) {
        super("HTTP " + status + ": " + body);
        this.status = status;
        this.body = body;
    }

    public int status() {
        return status;
    }

    public String body() {
        return body;
    }
}
