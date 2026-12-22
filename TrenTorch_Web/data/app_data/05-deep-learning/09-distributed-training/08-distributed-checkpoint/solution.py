import numpy as np


def shard_ranges(n, world):
    base, extra = divmod(n, world)
    ranges = []
    for i in range(world):
        start = i * base + min(i, extra)
        ranges.append((start, start + base + (1 if i < extra else 0)))
    return ranges


def shard(flat, world):
    return [flat[a:b].copy() for a, b in shard_ranges(len(flat), world)]


def solve(shards, new_world):
    flat = np.concatenate(shards) if shards else np.array([])
    return shard(flat, new_world)
