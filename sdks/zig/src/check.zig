const std = @import("std");
const pm = @import("portsmanager");

pub fn main() void {
    var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
    defer arena.deinit();
    var client = pm.Client.fromEnv(arena.allocator()) catch |err| fail(null, err);
    run(&client, arena.allocator()) catch |err| fail(client.last_error, err);
}

fn run(client: *pm.Client, arena: std.mem.Allocator) !void {
    var buf: [256]u8 = undefined;
    var stdout = std.fs.File.stdout().writer(&buf);
    const out = &stdout.interface;
    const ports = try client.listPorts(arena);
    try out.print("{d}\n", .{ports.len});
    try out.flush();
    const reservation = try client.nextFreePort(arena, "sdk-zig");
    try out.print("reserved {d}\n", .{reservation.port});
    try out.flush();
    _ = try client.setProductionPort(arena, reservation.port, 18080);
    try out.print("resolved {d}\n", .{try client.resolvePort(arena, "sdk-zig")});
    try out.flush();
}

fn fail(http: ?pm.HttpError, err: anyerror) noreturn {
    if (http) |e| {
        std.debug.print("check failed: HTTP {d}: {s}\n", .{ e.status, e.body });
    } else {
        std.debug.print("check failed: {s}\n", .{@errorName(err)});
    }
    std.process.exit(1);
}
