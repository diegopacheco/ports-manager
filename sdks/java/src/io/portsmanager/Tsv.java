package io.portsmanager;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

public final class Tsv {
    private static final Set<String> SOURCES = Set.of("host", "kind", "minikube");

    private Tsv() {
    }

    public static int validatePort(int port) {
        if (port < 1 || port > 65535) {
            throw new IllegalArgumentException("port out of range 1..65535: " + port);
        }
        return port;
    }

    public static List<PortEntry> parsePorts(String body) {
        List<PortEntry> entries = new ArrayList<>();
        for (String line : lines(body)) {
            entries.add(parseLine(line));
        }
        return entries;
    }

    public static Reservation parseReservation(String body) {
        List<String> lines = lines(body);
        if (lines.size() != 1) {
            throw new ParseException("expected one reservation line, got " + lines.size());
        }
        String[] f = lines.get(0).split("\t", -1);
        if (f.length != 2) {
            throw new ParseException("expected 2 fields, got " + f.length);
        }
        return new Reservation(port(f[0]), f[1]);
    }

    public static AppPort parseAppPort(String body) {
        List<String> lines = lines(body);
        if (lines.size() != 1) {
            throw new ParseException("expected one app port line, got " + lines.size());
        }
        String[] f = lines.get(0).split("\t", -1);
        if (f.length != 3) {
            throw new ParseException("expected 3 fields, got " + f.length);
        }
        return new AppPort(port(f[0]), port(f[1]), f[2]);
    }

    static PortEntry parseLine(String line) {
        String[] f = line.split("\t", -1);
        if (f.length != 9) {
            throw new ParseException("expected 9 fields, got " + f.length + ": " + line);
        }
        if (!SOURCES.contains(f[6])) {
            throw new ParseException("unknown source: " + f[6]);
        }
        String pid = optional(f[3]);
        return new PortEntry(
                port(f[0]),
                text(f[1]),
                text(f[2]),
                pid == null ? null : integer(pid),
                text(f[4]),
                text(f[5]),
                f[6],
                optional(f[7]),
                optional(f[8]));
    }

    private static List<String> lines(String body) {
        List<String> lines = new ArrayList<>(List.of(body.split("\n", -1)));
        if (lines.getLast().isEmpty()) {
            lines.removeLast();
        }
        return lines;
    }

    private static int port(String s) {
        int p = integer(s);
        if (p < 1 || p > 65535) {
            throw new ParseException("port out of range: " + s);
        }
        return p;
    }

    private static int integer(String s) {
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            throw new ParseException("not an integer: " + s);
        }
    }

    private static String optional(String s) {
        return s.equals("-") ? null : s;
    }

    private static String text(String s) {
        return s.equals("-") ? "" : s;
    }
}
