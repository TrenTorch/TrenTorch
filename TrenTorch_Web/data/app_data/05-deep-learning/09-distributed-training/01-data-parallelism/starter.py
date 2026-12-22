def shard_indices(n: int, world_size: int, rank: int, drop_last: bool = False) -> list:
    """
    Indices of a dataset of n items for one rank.
    drop_last=False: pad 0..n-1 cyclically to ceil(n / world_size) * world_size entries.
    drop_last=True: cut to (n // world_size) * world_size entries.
    Rank r takes entries r, r + world_size, ... Raise ValueError for a bad rank.
    """
    # TODO
    pass


def solve(n: int, world_size: int, drop_last: bool = False) -> list:
    """The list with the shard of every rank."""
    # TODO
    pass
