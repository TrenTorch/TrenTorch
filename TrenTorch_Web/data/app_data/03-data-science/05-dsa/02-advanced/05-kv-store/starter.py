import hashlib


def _hash(text: str) -> int:
    """A hash that is the same on every run (unlike Python's hash() for str)."""
    return int(hashlib.md5(text.encode()).hexdigest(), 16)


class ConsistentHashRing:
    """Maps keys to servers so that adding or removing a server moves few keys."""

    def __init__(self, replicas: int = 100):
        # TODO: a sorted list of ring positions and a position -> server map
        pass

    def add_node(self, node: str) -> None:
        """Add a server (place it on the ring `replicas` times)."""
        # TODO
        pass

    def remove_node(self, node: str) -> None:
        """Remove a server. Does nothing if it is not on the ring."""
        # TODO
        pass

    def get_node(self, key: str):
        """The server that owns key, or None if the ring is empty."""
        # TODO: first position clockwise from hash(key), wrapping around
        pass
