def solve(stages: int, microbatches: int) -> list:
    """
    1F1B schedule. For stage s: warm-up of min(stages - s - 1, m) forwards, then
    m - warm-up times (next forward, next backward), then the remaining backwards.

    Returns:
        One list per stage of ("F", i) / ("B", i) operations.
    """
    # TODO
    pass


def max_in_flight(ops: list) -> int:
    """Peak of (#forwards - #backwards) over the prefixes of ops."""
    # TODO
    pass
