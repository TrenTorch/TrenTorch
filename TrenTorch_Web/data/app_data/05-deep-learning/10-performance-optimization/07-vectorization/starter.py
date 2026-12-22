def simd_sum(values: list, lanes: int):
    """Sum with a `lanes`-wide vector accumulator, padding the last group with 0, then a horizontal sum. 0 if empty."""
    # TODO
    pass


def iterations(n: int, lanes: int) -> int:
    """ceil(n / lanes)"""
    # TODO
    pass


def speedup(n: int, lanes: int) -> float:
    """n / iterations(n, lanes); 1.0 for n = 0."""
    # TODO
    pass


def padding_waste(n: int, lanes: int) -> float:
    """(iterations * lanes - n) / (iterations * lanes); 0.0 for n = 0."""
    # TODO
    pass
