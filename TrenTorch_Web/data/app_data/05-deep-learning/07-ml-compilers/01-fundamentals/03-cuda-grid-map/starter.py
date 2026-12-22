def solve(shape: tuple, block: tuple) -> dict:
    """
    shape: data size along each axis, x first (1 to 3 axes)
    block: threads per block along each axis, x first

    Returns:
        {"grid": blocks per axis (a tuple, rounded up),
         "threads": total threads launched,
         "idle": launched threads that fall outside the shape}
    """
    # TODO: round up with integer arithmetic
    pass


def thread_index(block_idx: tuple, thread_idx: tuple, block: tuple) -> tuple:
    """Global index of a thread: block_idx * block + thread_idx on each axis."""
    # TODO
    pass


def in_bounds(index: tuple, shape: tuple) -> bool:
    """True if 0 <= index[i] < shape[i] on every axis."""
    # TODO
    pass
