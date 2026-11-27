const std = @import("std");
const tsv = @import("tsv.zig");

pub const default_url = "http://127.0.0.1:4747";

pub const production_vars = [_][]const u8{ "ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV" };

pub fn isProduction(getenv: *const fn ([]const u8) ?[]const u8) bool {
    for (production_vars) |name| {
        const value = std.mem.trim(u8, getenv(name) orelse continue, " \t\r\n");
        if (std.ascii.eqlIgnoreCase(value, "prod") or std.ascii.eqlIgnoreCase(value, "production")) return true;
    }
    return false;
}

fn processEnv(name: []const u8) ?[]const u8 {
    return std.posix.getenv(name);
}

pub const HttpError = struct {
    status: u16,
    body: []const u8,
};

pub const Client = struct {
    host: []const u8,
    port: u16,
    correlation_id: [36]u8,
    last_error: ?HttpError = null,

    pub fn init(base_url: []const u8) !Client {
        const scheme = "http://";
        if (!std.mem.startsWith(u8, base_url, scheme)) return error.UnsupportedUrl;
        const rest = base_url[scheme.len..];
        const authority = rest[0 .. std.mem.indexOfScalar(u8, rest, '/') orelse rest.len];
        const colon = std.mem.lastIndexOfScalar(u8, authority, ':');
        return .{
            .host = if (colon) |c| authority[0..c] else authority,
            .port = if (colon) |c| try std.fmt.parseInt(u16, authority[c + 1 ..], 10) else 80,
            .correlation_id = randomId(),
        };
    }

    pub fn fromEnv(allocator: std.mem.Allocator) !Client {
        const url = std.process.getEnvVarOwned(allocator, "PM_URL") catch |err| switch (err) {
            error.EnvironmentVariableNotFound => return init(default_url),
            else => return err,
        };
        return init(if (url.len == 0) default_url else url);
    }

    pub fn listPorts(self: *Client, arena: std.mem.Allocator) ![]tsv.PortEntry {
        return tsv.parsePorts(arena, try self.request(arena, "GET", "/v1/ports?format=tsv", ""));
    }

    pub fn getPort(self: *Client, arena: std.mem.Allocator, port: i64) ![]tsv.PortEntry {
        const p = try tsv.validatePort(port);
        const path = try std.fmt.allocPrint(arena, "/v1/ports/{d}?format=tsv", .{p});
        return tsv.parsePorts(arena, try self.request(arena, "GET", path, ""));
    }

    pub fn getApp(self: *Client, arena: std.mem.Allocator, name: []const u8) ![]tsv.PortEntry {
        const path = try std.fmt.allocPrint(arena, "/v1/apps/{s}?format=tsv", .{try encode(arena, name)});
        return tsv.parsePorts(arena, try self.request(arena, "GET", path, ""));
    }

    pub fn nextFreePort(self: *Client, arena: std.mem.Allocator, app: []const u8) !tsv.Reservation {
        const body = try std.fmt.allocPrint(arena, "{{\"app\":{s}}}", .{try tsv.jsonQuote(arena, app)});
        return tsv.parseReservation(try self.request(arena, "POST", "/v1/ports/next?format=tsv", body));
    }

    pub fn setProductionPort(self: *Client, arena: std.mem.Allocator, port: i64, production_port: i64) !tsv.AppPort {
        const p = try tsv.validatePort(port);
        const prod = try tsv.validatePort(production_port);
        const path = try std.fmt.allocPrint(arena, "/v1/registry/{d}/production?format=tsv", .{p});
        const body = try std.fmt.allocPrint(arena, "{{\"productionPort\":{d}}}", .{prod});
        return tsv.parseAppPort(try self.request(arena, "PUT", path, body));
    }

    pub fn resolvePort(self: *Client, arena: std.mem.Allocator, app: []const u8) !u16 {
        const path = try std.fmt.allocPrint(arena, "/v1/apps/{s}/port?format=tsv", .{try encode(arena, app)});
        const found = try tsv.parseAppPort(try self.request(arena, "GET", path, ""));
        return if (isProduction(&processEnv)) found.production_port else found.port;
    }

    fn request(self: *Client, arena: std.mem.Allocator, method: []const u8, path: []const u8, body: []const u8) ![]const u8 {
        const content = if (body.len > 0)
            try std.fmt.allocPrint(arena, "Content-Type: application/json\r\nContent-Length: {d}\r\n", .{body.len})
        else
            "";
        const req = try std.fmt.allocPrint(
            arena,
            "{s} {s} HTTP/1.1\r\nHost: {s}:{d}\r\nX-Correlation-Id: {s}\r\nConnection: close\r\n{s}\r\n{s}",
            .{ method, path, self.host, self.port, &self.correlation_id, content, body },
        );

        const stream = try std.net.tcpConnectToHost(arena, self.host, self.port);
        defer stream.close();
        var sent: usize = 0;
        while (sent < req.len) sent += try std.posix.write(stream.handle, req[sent..]);

        var raw: std.ArrayList(u8) = .empty;
        var buf: [4096]u8 = undefined;
        while (true) {
            const n = try std.posix.read(stream.handle, &buf);
            if (n == 0) break;
            try raw.appendSlice(arena, buf[0..n]);
        }

        const head_end = std.mem.indexOf(u8, raw.items, "\r\n\r\n") orelse return error.MalformedResponse;
        if (head_end < 12) return error.MalformedResponse;
        const head = raw.items[0..head_end];
        const status = std.fmt.parseInt(u16, head[9..12], 10) catch return error.MalformedResponse;
        var payload: []const u8 = raw.items[head_end + 4 ..];
        if (std.ascii.indexOfIgnoreCase(head, "transfer-encoding: chunked") != null) payload = try dechunk(arena, payload);
        if (status < 200 or status > 299) {
            self.last_error = .{ .status = status, .body = payload };
            return error.HttpStatus;
        }
        return payload;
    }
};

fn dechunk(arena: std.mem.Allocator, raw: []const u8) ![]const u8 {
    var out: std.ArrayList(u8) = .empty;
    var pos: usize = 0;
    while (true) {
        const eol = std.mem.indexOfPos(u8, raw, pos, "\r\n") orelse return error.MalformedResponse;
        const size_text = raw[pos..eol];
        const size_end = std.mem.indexOfScalar(u8, size_text, ';') orelse size_text.len;
        const size = std.fmt.parseInt(usize, size_text[0..size_end], 16) catch return error.MalformedResponse;
        if (size == 0) return out.items;
        if (eol + 2 + size > raw.len) return error.MalformedResponse;
        try out.appendSlice(arena, raw[eol + 2 .. eol + 2 + size]);
        pos = eol + 2 + size + 2;
    }
}

fn encode(arena: std.mem.Allocator, s: []const u8) ![]const u8 {
    const hex = "0123456789ABCDEF";
    var out: std.ArrayList(u8) = .empty;
    for (s) |c| {
        if (std.ascii.isAlphanumeric(c) or c == '-' or c == '_' or c == '.' or c == '~') {
            try out.append(arena, c);
        } else {
            try out.appendSlice(arena, &[_]u8{ '%', hex[c >> 4], hex[c & 15] });
        }
    }
    return out.items;
}

fn randomId() [36]u8 {
    const hex = "0123456789abcdef";
    var bytes: [16]u8 = undefined;
    std.crypto.random.bytes(&bytes);
    var id: [36]u8 = undefined;
    var j: usize = 0;
    for (bytes, 0..) |b, i| {
        if (i == 4 or i == 6 or i == 8 or i == 10) {
            id[j] = '-';
            j += 1;
        }
        id[j] = hex[b >> 4];
        id[j + 1] = hex[b & 15];
        j += 2;
    }
    return id;
}
