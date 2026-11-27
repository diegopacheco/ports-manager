import sys

from .client import Client


def main() -> int:
    try:
        client = Client()
        print(len(client.list_ports()))
        reservation = client.next_free_port("sdk-python")
        print(f"reserved {reservation.port}")
        client.set_production_port(reservation.port, 18080)
        print(f"resolved {client.resolve_port('sdk-python')}")
        return 0
    except Exception as error:
        print(f"check failed: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
