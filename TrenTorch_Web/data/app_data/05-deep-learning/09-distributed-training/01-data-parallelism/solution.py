def shard_indices(n, world_size, rank, drop_last=False):
    if not 0 <= rank < world_size:
        raise ValueError("rank must be in 0 .. world_size - 1")
    indices = list(range(n))
    if drop_last:
        total = (n // world_size) * world_size
        indices = indices[:total]
    else:
        total = -(-n // world_size) * world_size
        if n:
            indices = (indices * (-(-total // n)))[:total]
    return indices[rank::world_size]


def solve(n, world_size, drop_last=False):
    return [shard_indices(n, world_size, r, drop_last) for r in range(world_size)]
