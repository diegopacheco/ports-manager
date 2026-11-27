package io.portsmanager;

public record PortEntry(
        int port,
        String protocol,
        String address,
        Integer pid,
        String process,
        String app,
        String source,
        String cluster,
        String namespace) {
}
