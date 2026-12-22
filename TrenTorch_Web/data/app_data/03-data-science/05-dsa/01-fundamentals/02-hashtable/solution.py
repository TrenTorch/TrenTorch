class HashTable:
    """A hash map that resolves collisions by chaining."""

    def __init__(self, capacity: int = 8):
        self.capacity = capacity
        self.buckets = [[] for _ in range(capacity)]
        self.size = 0

    def _bucket(self, key):
        return self.buckets[hash(key) % self.capacity]

    def _find(self, key):
        for entry in self._bucket(key):
            if entry[0] == key:
                return entry
        return None

    def put(self, key, value) -> None:
        """Store key -> value, replacing the value if key already exists."""
        entry = self._find(key)
        if entry is not None:
            entry[1] = value
            return
        self._bucket(key).append([key, value])
        self.size += 1
        if self.size > 0.75 * self.capacity:
            self._grow()

    def _grow(self) -> None:
        old = self.buckets
        self.capacity *= 2
        self.buckets = [[] for _ in range(self.capacity)]
        for bucket in old:
            for key, value in bucket:
                self.buckets[hash(key) % self.capacity].append([key, value])

    def get(self, key, default=None):
        """Return the value for key, or default if key is missing."""
        entry = self._find(key)
        return default if entry is None else entry[1]

    def remove(self, key) -> bool:
        """Delete key. Return True if it was present, False otherwise."""
        bucket = self._bucket(key)
        for i, entry in enumerate(bucket):
            if entry[0] == key:
                del bucket[i]
                self.size -= 1
                return True
        return False

    def __len__(self) -> int:
        return self.size
