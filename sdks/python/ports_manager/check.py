import sys

from .client import Client


def main() -> int:
    try:
        client = Client()
        print(len(client.list_ports()))
        print(f"reserved {client.next_free_port('sdk-python').port}")
        return 0
    except Exception as error:
        print(f"check failed: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
