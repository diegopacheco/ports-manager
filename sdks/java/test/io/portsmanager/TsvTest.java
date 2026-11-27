package io.portsmanager;

import java.util.List;
import java.util.Objects;

public final class TsvTest {
    private static int failures = 0;

    private static final String SAMPLE =
            "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n"
            + "30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n";

    public static void main(String[] args) {
        parsesSampleIntoTypedEntries();
        dashBecomesNullForOptionalFields();
        emptyBodyIsEmptyList();
        rejectsLineWithTooFewFields();
        rejectsLineWithTooManyFields();
        rejectsNonIntegerPort();
        rejectsNonIntegerPid();
        rejectsUnknownSource();
        rejectsBlankLineInsideBody();
        parsesReservation();
        rejectsMalformedReservation();
        validatesPortRange();
        quotesJsonStrings();
        if (failures > 0) {
            System.out.println("FAILED " + failures);
            System.exit(1);
        }
        System.out.println("ALL TESTS PASSED");
    }

    private static void parsesSampleIntoTypedEntries() {
        List<PortEntry> e = Tsv.parsePorts(SAMPLE);
        check("sample has two entries", e.size(), 2);
        check("first entry", e.get(0), new PortEntry(5000, "tcp", "*", 698, "ControlCenter", "ControlCenter", "host", null, null));
        check("second entry", e.get(1), new PortEntry(30080, "tcp", "10.96.0.5", null, "svc/NodePort", "web", "kind", "dev", "shop"));
    }

    private static void dashBecomesNullForOptionalFields() {
        PortEntry e = Tsv.parsePorts("80\ttcp\t*\t-\tnginx\tnginx\tminikube\t-\t-\n").getFirst();
        check("pid dash is null", e.pid(), null);
        check("cluster dash is null", e.cluster(), null);
        check("namespace dash is null", e.namespace(), null);
    }

    private static void emptyBodyIsEmptyList() {
        check("empty body", Tsv.parsePorts("").size(), 0);
    }

    private static void rejectsLineWithTooFewFields() {
        fails("8 fields", () -> Tsv.parsePorts("80\ttcp\t*\t1\tp\ta\thost\t-\n"));
    }

    private static void rejectsLineWithTooManyFields() {
        fails("10 fields", () -> Tsv.parsePorts("80\ttcp\t*\t1\tp\ta\thost\t-\t-\textra\n"));
    }

    private static void rejectsNonIntegerPort() {
        fails("port abc", () -> Tsv.parsePorts("abc\ttcp\t*\t1\tp\ta\thost\t-\t-\n"));
    }

    private static void rejectsNonIntegerPid() {
        fails("pid x", () -> Tsv.parsePorts("80\ttcp\t*\tx\tp\ta\thost\t-\t-\n"));
    }

    private static void rejectsUnknownSource() {
        fails("source docker", () -> Tsv.parsePorts("80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n"));
    }

    private static void rejectsBlankLineInsideBody() {
        fails("blank line", () -> Tsv.parsePorts("\n" + SAMPLE));
    }

    private static void parsesReservation() {
        check("reservation", Tsv.parseReservation("4100\tsdk-java\n"), new Reservation(4100, "sdk-java"));
    }

    private static void rejectsMalformedReservation() {
        fails("reservation one field", () -> Tsv.parseReservation("4100\n"));
        fails("reservation bad port", () -> Tsv.parseReservation("0\tapp\n"));
    }

    private static void validatesPortRange() {
        check("port 1 ok", Tsv.validatePort(1), 1);
        check("port 65535 ok", Tsv.validatePort(65535), 65535);
        fails("port 0", () -> Tsv.validatePort(0));
        fails("port 65536", () -> Tsv.validatePort(65536));
        fails("client rejects port 0 before any request", () -> new PortsManagerClient("http://127.0.0.1:1").getPort(0));
    }

    private static void quotesJsonStrings() {
        check("json quote", Json.quote("a\"b\\c"), "\"a\\\"b\\\\c\"");
    }

    private interface Action {
        void run() throws Exception;
    }

    private static void fails(String name, Action action) {
        try {
            action.run();
            failures++;
            System.out.println("FAIL " + name + ": expected an error");
        } catch (ParseException | IllegalArgumentException e) {
            System.out.println("ok   " + name);
        } catch (Exception e) {
            failures++;
            System.out.println("FAIL " + name + ": wrong error " + e);
        }
    }

    private static void check(String name, Object actual, Object expected) {
        if (Objects.equals(actual, expected)) {
            System.out.println("ok   " + name);
        } else {
            failures++;
            System.out.println("FAIL " + name + ": expected " + expected + " got " + actual);
        }
    }
}
