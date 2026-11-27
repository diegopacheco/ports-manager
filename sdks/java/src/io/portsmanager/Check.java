package io.portsmanager;

public final class Check {
    private Check() {
    }

    public static void main(String[] args) {
        try {
            PortsManagerClient client = new PortsManagerClient();
            System.out.println(client.listPorts().size());
            System.out.println("reserved " + client.nextFreePort("sdk-java").port());
        } catch (Exception e) {
            System.err.println("check failed: " + e.getMessage());
            System.exit(1);
        }
    }
}
