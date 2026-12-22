class HashTable:
    """A hash map that resolves collisions by chaining.

    Attributes the tests look at:
        capacity: number of buckets (starts at the value passed in, 8 by default)
        buckets:  list of `capacity` lists; each entry is a [key, value] pair
        size:     number of stored keys
    """

    def __init__(self, capacity: int = 8):
        # TODO: set capacity, buckets and size (see the Statement)
        pass

    def put(self, key, value) -> None:
        """Store key -> value, replacing the value if key already exists."""
        # TODO: remember to grow when len(self) > 0.75 * capacity
        pass

    def get(self, key, default=None):
        """Return the value for key, or default if key is missing."""
        # TODO
        pass

    def remove(self, key) -> bool:
        """Delete key. Return True if it was present, False otherwise."""
        # TODO
        pass

    def __len__(self) -> int:
        # TODO
        pass
