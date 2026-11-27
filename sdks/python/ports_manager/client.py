import json
import os
import urllib.error
import urllib.parse
import urllib.request
import uuid
from typing import List, Optional

from .types import AppPort, PortEntry, Reservation, is_production, parse_app_port, parse_entries, parse_reservation, validate_port

DEFAULT_URL = "http://127.0.0.1:4747"


class PortsManagerError(Exception):
    def __init__(self, status: int, body: str):
        super().__init__(f"HTTP {status}: {body}")
        self.status = status
        self.body = body


class Client:
    def __init__(self, base_url: Optional[str] = None, timeout: float = 10.0):
        self.base_url = (base_url or os.environ.get("PM_URL") or DEFAULT_URL).rstrip("/")
        self.timeout = timeout
        self.correlation_id = str(uuid.uuid4())

    def list_ports(self) -> List[PortEntry]:
        return parse_entries(self._request("GET", "/v1/ports"))

    def get_port(self, port: int) -> List[PortEntry]:
        return parse_entries(self._request("GET", f"/v1/ports/{validate_port(port)}"))

    def get_app(self, name: str) -> List[PortEntry]:
        return parse_entries(self._request("GET", f"/v1/apps/{urllib.parse.quote(name, safe='')}"))

    def next_free_port(self, app: str) -> Reservation:
        return parse_reservation(self._request("POST", "/v1/ports/next", {"app": app}))

    def set_production_port(self, port: int, production_port: int) -> AppPort:
        payload = {"productionPort": validate_port(production_port)}
        return parse_app_port(self._request("PUT", f"/v1/registry/{validate_port(port)}/production", payload))

    def resolve_port(self, app: str) -> int:
        found = parse_app_port(self._request("GET", f"/v1/apps/{urllib.parse.quote(app, safe='')}/port"))
        return found.production_port if is_production(os.environ) else found.port

    def _request(self, method: str, path: str, payload: Optional[dict] = None) -> str:
        headers = {"X-Correlation-Id": self.correlation_id}
        data = None
        if payload is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(payload).encode()
        request = urllib.request.Request(f"{self.base_url}{path}?format=tsv", data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as response:
                return response.read().decode()
        except urllib.error.HTTPError as error:
            raise PortsManagerError(error.code, error.read().decode()) from None
