def solve(shape, block):
    """Blocks per axis, total threads and idle threads for a launch."""
    grid = tuple((n + b - 1) // b for n, b in zip(shape, block))
    threads = 1
    useful = 1
    for g, b, n in zip(grid, block, shape):
        threads *= g * b
        useful *= n
    return {"grid": grid, "threads": threads, "idle": threads - useful}


def thread_index(block_idx, thread_idx, block):
    return tuple(bi * b + t for bi, t, b in zip(block_idx, thread_idx, block))


def in_bounds(index, shape):
    return all(0 <= i < n for i, n in zip(index, shape))
