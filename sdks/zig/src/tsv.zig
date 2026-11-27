const std = @import("std");

pub const Source = enum { host, kind, minikube };

pub const PortEntry = struct {
    port: u16,
    protocol: []const u8,
    address: []const u8,
    pid: ?u32,
    process: []const u8,
    app: []const u8,
    source: Source,
    cluster: ?[]const u8,
    namespace: ?[]const u8,
};

pub const Reservation = struct {
    port: u16,
    app: []const u8,
};

pub const AppPort = struct {
    port: u16,
    production_port: u16,
    app: []const u8,
};

pub const ParseError = error{ FieldCount, LineCount, InvalidInteger, PortOutOfRange, UnknownSource };

pub fn validatePort(port: i64) error{PortOutOfRange}!u16 {
    if (port < 1 or port > 65535) return error.PortOutOfRange;
    return @intCast(port);
}

pub fn parsePorts(allocator: std.mem.Allocator, body: []const u8) (ParseError || std.mem.Allocator.Error)![]PortEntry {
    var entries: std.ArrayList(PortEntry) = .empty;
    errdefer entries.deinit(allocator);
    var it = lines(body);
    while (it) |*lines_it| {
        const line = lines_it.next() orelse break;
        try entries.append(allocator, try parseLine(line));
    }
    return entries.toOwnedSlice(allocator);
}

pub fn parseReservation(body: []const u8) ParseError!Reservation {
    var it = lines(body) orelse return error.LineCount;
    const line = it.next() orelse return error.LineCount;
    if (it.next() != null) return error.LineCount;
    var f: [2][]const u8 = undefined;
    try fields(line, &f);
    return .{ .port = try portField(f[0]), .app = f[1] };
}

pub fn parseAppPort(body: []const u8) ParseError!AppPort {
    var it = lines(body) orelse return error.LineCount;
    const line = it.next() orelse return error.LineCount;
    if (it.next() != null) return error.LineCount;
    var f: [3][]const u8 = undefined;
    try fields(line, &f);
    return .{ .port = try portField(f[0]), .production_port = try portField(f[1]), .app = f[2] };
}

pub fn parseLine(line: []const u8) ParseError!PortEntry {
    var f: [9][]const u8 = undefined;
    try fields(line, &f);
    const pid = optional(f[3]);
    return .{
        .port = try portField(f[0]),
        .protocol = text(f[1]),
        .address = text(f[2]),
        .pid = if (pid) |p| try integer(u32, p) else null,
        .process = text(f[4]),
        .app = text(f[5]),
        .source = std.meta.stringToEnum(Source, f[6]) orelse return error.UnknownSource,
        .cluster = optional(f[7]),
        .namespace = optional(f[8]),
    };
}

fn lines(body: []const u8) ?std.mem.SplitIterator(u8, .scalar) {
    if (body.len == 0) return null;
    const trimmed = if (body[body.len - 1] == '\n') body[0 .. body.len - 1] else body;
    return std.mem.splitScalar(u8, trimmed, '\n');
}

fn fields(line: []const u8, out: [][]const u8) ParseError!void {
    var it = std.mem.splitScalar(u8, line, '\t');
    var i: usize = 0;
    while (it.next()) |part| : (i += 1) {
        if (i == out.len) return error.FieldCount;
        out[i] = part;
    }
    if (i != out.len) return error.FieldCount;
}

fn integer(comptime T: type, s: []const u8) ParseError!T {
    for (s) |c| if (!std.ascii.isDigit(c)) return error.InvalidInteger;
    return std.fmt.parseInt(T, s, 10) catch error.InvalidInteger;
}

fn portField(s: []const u8) ParseError!u16 {
    return validatePort(try integer(i64, s)) catch error.PortOutOfRange;
}

fn optional(s: []const u8) ?[]const u8 {
    return if (std.mem.eql(u8, s, "-")) null else s;
}

fn text(s: []const u8) []const u8 {
    return if (std.mem.eql(u8, s, "-")) "" else s;
}

pub fn jsonQuote(allocator: std.mem.Allocator, s: []const u8) std.mem.Allocator.Error![]u8 {
    const hex = "0123456789abcdef";
    var out: std.ArrayList(u8) = .empty;
    errdefer out.deinit(allocator);
    try out.append(allocator, '"');
    for (s) |c| {
        switch (c) {
            '"' => try out.appendSlice(allocator, "\\\""),
            '\\' => try out.appendSlice(allocator, "\\\\"),
            0...0x1f => try out.appendSlice(allocator, &[_]u8{ '\\', 'u', '0', '0', hex[c >> 4], hex[c & 15] }),
            else => try out.append(allocator, c),
        }
    }
    try out.append(allocator, '"');
    return out.toOwnedSlice(allocator);
}
