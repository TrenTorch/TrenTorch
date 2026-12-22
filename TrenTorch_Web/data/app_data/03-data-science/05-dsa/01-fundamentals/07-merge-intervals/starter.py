def solve(intervals: list[list[int]]) -> list[list[int]]:
    """
    intervals: list of [start, end] with start <= end, in any order.
               Intervals that share at least one point overlap, so
               [1, 4] and [4, 5] merge into [1, 5].

    Returns:
        The merged intervals, sorted by start, as a list of [start, end].
        Aim for O(n log n) time.
    """
    # TODO: sort first, then sweep (see Theory)
    pass
