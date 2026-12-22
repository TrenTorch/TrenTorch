import bisect
import hashlib


def _hash(text: str) -> int:
    """A hash that is the same on every run (unlike Python's hash() for str)."""
    return int(hashlib.md5(text.encode()).hexdigest(), 16)


class ConsistentHashRing:
    """Maps keys to servers so that adding or removing a server moves few keys."""

    def __init__(self, replicas: int = 100):
        self.replicas = replicas
        self.ring = []  # sorted positions
        self.owner = {}  # position -> server
        self.nodes = set()

    def add_node(self, node: str) -> None:
        if node in self.nodes:
            return
        self.nodes.add(node)
        for i in range(self.replicas):
            position = _hash(f"{node}#{i}")
            if position not in self.owner:
                bisect.insort(self.ring, position)
            self.owner[position] = node

    def remove_node(self, node: str) -> None:
        if node not in self.nodes:
            return
        self.nodes.discard(node)
        for i in range(self.replicas):
            position = _hash(f"{node}#{i}")
            if self.owner.get(position) == node:
                del self.owner[position]
                self.ring.pop(bisect.bisect_left(self.ring, position))

    def get_node(self, key: str):
        if not self.ring:
            return None
        index = bisect.bisect_left(self.ring, _hash(key))
        if index == len(self.ring):
            index = 0
        return self.owner[self.ring[index]]
