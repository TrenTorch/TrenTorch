def cost(n: int, body: float, overhead: float, u: int = 1) -> float:
    """(n // u) * (u * body + overhead) + (n % u) * (body + overhead)"""
    # TODO
    pass


def unrolled_sum(values: list, u: int):
    """
    Sum with u accumulators: group elements go to acc[0..u-1], the tail goes to acc[0],
    the result is acc[0] + acc[1] + ... ; 0 for an empty list.
    """
    # TODO
    pass


def best_unroll(n: int, body: float, overhead: float, factors: list) -> int:
    """The factor with the lowest cost; ties: the smaller factor."""
    # TODO
    pass
