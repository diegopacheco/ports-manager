from dataclasses import dataclass
from typing import List, Mapping, Optional

SOURCES = ("host", "kind", "minikube")
PRODUCTION_VARS = ("ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV")
PRODUCTION_VALUES = ("prod", "production")


class ParseError(ValueError):
    pass


@dataclass(frozen=True)
class PortEntry:
    port: int
    protocol: str
    address: str
    pid: Optional[int]
    process: str
    app: str
    source: str
    cluster: Optional[str]
    namespace: Optional[str]


@dataclass(frozen=True)
class Reservation:
    port: int
    app: str


@dataclass(frozen=True)
class AppPort:
    port: int
    production_port: int
    app: str


def is_production(env: Mapping[str, str]) -> bool:
    return any(env.get(name, "").strip().lower() in PRODUCTION_VALUES for name in PRODUCTION_VARS)


def validate_port(port: int) -> int:
    if isinstance(port, bool) or not isinstance(port, int) or port < 1 or port > 65535:
        raise ValueError(f"port must be an integer between 1 and 65535, got {port!r}")
    return port


def _int(value: str, name: str) -> int:
    if not value.isdigit():
        raise ParseError(f"{name} is not an integer: {value!r}")
    return int(value)


def _opt(value: str) -> Optional[str]:
    return None if value == "-" else value


def _fields(line: str, count: int) -> List[str]:
    fields = line.split("\t")
    if len(fields) != count:
        raise ParseError(f"expected {count} fields, got {len(fields)}: {line!r}")
    return fields


def _lines(body: str) -> List[str]:
    return [line for line in body.split("\n") if line != ""]


def parse_entry(line: str) -> PortEntry:
    port, protocol, address, pid, process, app, source, cluster, namespace = _fields(line, 9)
    if source not in SOURCES:
        raise ParseError(f"unknown source: {source!r}")
    return PortEntry(
        port=_int(port, "port"),
        protocol=protocol,
        address=address,
        pid=None if pid == "-" else _int(pid, "pid"),
        process=process,
        app=app,
        source=source,
        cluster=_opt(cluster),
        namespace=_opt(namespace),
    )


def parse_entries(body: str) -> List[PortEntry]:
    return [parse_entry(line) for line in _lines(body)]


def parse_reservation(body: str) -> Reservation:
    lines = _lines(body)
    if len(lines) != 1:
        raise ParseError(f"expected one reservation line, got {len(lines)}")
    port, app = _fields(lines[0], 2)
    return Reservation(port=_int(port, "port"), app=app)


def parse_app_port(body: str) -> AppPort:
    lines = _lines(body)
    if len(lines) != 1:
        raise ParseError(f"expected one app port line, got {len(lines)}")
    port, production_port, app = _fields(lines[0], 3)
    return AppPort(port=_int(port, "port"), production_port=_int(production_port, "production port"), app=app)
