package io.portsmanager;

public final class Check {
    private Check() {
    }

    public static void main(String[] args) {
        try {
            PortsManagerClient client = new PortsManagerClient();
            System.out.println(client.listPorts().size());
            Reservation reservation = client.nextFreePort("sdk-java");
            System.out.println("reserved " + reservation.port());
            client.setProductionPort(reservation.port(), 18080);
            System.out.println("resolved " + client.resolvePort("sdk-java"));
        } catch (Exception e) {
            System.err.println("check failed: " + e.getMessage());
            System.exit(1);
        }
    }
}
