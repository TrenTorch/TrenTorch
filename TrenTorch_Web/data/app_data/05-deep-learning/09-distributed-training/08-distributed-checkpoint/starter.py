import numpy as np


def shard_ranges(n: int, world: int) -> list:
    """(start, end) of each of `world` shards of n items; sizes differ by at most one, the first n % world are larger."""
    # TODO
    pass


def shard(flat: np.ndarray, world: int) -> list:
    """The shards of a 1-D array, as a list of arrays."""
    # TODO
    pass


def solve(shards: list, new_world: int) -> list:
    """The same data cut again into new_world shards."""
    # TODO
    pass
