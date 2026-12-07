"""Check the listeners' kernel bindings, including a listener that never replies."""

import errno
import json
import socket
import sys

# Winsock may report WSAEACCES or WSAEADDRINUSE for an occupied address.
WINDOWS_BIND_CONFLICTS = {10013, 10048}


def occupied(host: str, port: int) -> bool:
    family = socket.AF_INET6 if ":" in host else socket.AF_INET
    address, _, zone = host.partition("%")
    with socket.socket(family, socket.SOCK_STREAM) as probe:
        # Windows provides an explicit exclusive-bind option.
        exclusive = getattr(socket, "SO_EXCLUSIVEADDRUSE", None)
        if exclusive is not None:
            probe.setsockopt(socket.SOL_SOCKET, exclusive, 1)
        try:
            # Only reserve the address. This socket never listens or accepts traffic.
            if family == socket.AF_INET6:
                probe.bind((address, port, 0, int(zone or 0)))
            else:
                probe.bind((address, port))
        except OSError as error:
            if (
                error.errno == errno.EADDRINUSE
                or getattr(error, "winerror", None) in WINDOWS_BIND_CONFLICTS
            ):
                return True
            raise
    return False


if __name__ == "__main__":
    targets = json.load(sys.stdin)
    for port in targets["ports"]:
        if not occupied("127.0.0.1", port):
            sys.exit(f"Expected a loopback listener at 127.0.0.1 port {port}")
        for host in targets["hosts"]:
            if occupied(host, port):
                sys.exit(f"Non-loopback address {host} port {port} is already bound")
