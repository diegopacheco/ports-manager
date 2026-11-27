const std = @import("std");
const pm = @import("root.zig");
const testing = std.testing;

const sample =
    "5000\ttcp\t*\t698\tControlCenter\tControlCenter\thost\t-\t-\n" ++
    "30080\ttcp\t10.96.0.5\t-\tsvc/NodePort\tweb\tkind\tdev\tshop\n";

test "parses sample into typed entries" {
    const entries = try pm.parsePorts(testing.allocator, sample);
    defer testing.allocator.free(entries);
    try testing.expectEqual(@as(usize, 2), entries.len);
    try testing.expectEqualDeep(pm.PortEntry{
        .port = 5000,
        .protocol = "tcp",
        .address = "*",
        .pid = 698,
        .process = "ControlCenter",
        .app = "ControlCenter",
        .source = .host,
        .cluster = null,
        .namespace = null,
    }, entries[0]);
    try testing.expectEqualDeep(pm.PortEntry{
        .port = 30080,
        .protocol = "tcp",
        .address = "10.96.0.5",
        .pid = null,
        .process = "svc/NodePort",
        .app = "web",
        .source = .kind,
        .cluster = "dev",
        .namespace = "shop",
    }, entries[1]);
}

test "dash becomes null for optional fields" {
    const entries = try pm.parsePorts(testing.allocator, "80\ttcp\t*\t-\tnginx\tnginx\tminikube\t-\t-\n");
    defer testing.allocator.free(entries);
    try testing.expectEqual(@as(?u32, null), entries[0].pid);
    try testing.expectEqual(@as(?[]const u8, null), entries[0].cluster);
    try testing.expectEqual(@as(?[]const u8, null), entries[0].namespace);
    try testing.expectEqual(pm.Source.minikube, entries[0].source);
}

test "empty body is empty list" {
    const entries = try pm.parsePorts(testing.allocator, "");
    defer testing.allocator.free(entries);
    try testing.expectEqual(@as(usize, 0), entries.len);
}

test "malformed lines are rejected" {
    try testing.expectError(error.FieldCount, pm.parsePorts(testing.allocator, "80\ttcp\t*\t1\tp\ta\thost\t-\n"));
    try testing.expectError(error.FieldCount, pm.parsePorts(testing.allocator, "80\ttcp\t*\t1\tp\ta\thost\t-\t-\textra\n"));
    try testing.expectError(error.InvalidInteger, pm.parsePorts(testing.allocator, "abc\ttcp\t*\t1\tp\ta\thost\t-\t-\n"));
    try testing.expectError(error.InvalidInteger, pm.parsePorts(testing.allocator, "80\ttcp\t*\tx\tp\ta\thost\t-\t-\n"));
    try testing.expectError(error.UnknownSource, pm.parsePorts(testing.allocator, "80\ttcp\t*\t1\tp\ta\tdocker\t-\t-\n"));
    try testing.expectError(error.FieldCount, pm.parsePorts(testing.allocator, "\n" ++ sample));
}

test "parses reservation" {
    try testing.expectEqualDeep(pm.Reservation{ .port = 4100, .app = "sdk-zig" }, try pm.parseReservation("4100\tsdk-zig\n"));
    try testing.expectError(error.FieldCount, pm.parseReservation("4100\n"));
    try testing.expectError(error.PortOutOfRange, pm.parseReservation("0\tapp\n"));
}

test "validates port range" {
    try testing.expectEqual(@as(u16, 1), try pm.validatePort(1));
    try testing.expectEqual(@as(u16, 65535), try pm.validatePort(65535));
    try testing.expectError(error.PortOutOfRange, pm.validatePort(0));
    try testing.expectError(error.PortOutOfRange, pm.validatePort(65536));
    var client = try pm.Client.init("http://127.0.0.1:1");
    try testing.expectError(error.PortOutOfRange, client.getPort(testing.allocator, 0));
}

test "quotes json strings" {
    const quoted = try @import("tsv.zig").jsonQuote(testing.allocator, "a\"b\\c");
    defer testing.allocator.free(quoted);
    try testing.expectEqualStrings("\"a\\\"b\\\\c\"", quoted);
}
