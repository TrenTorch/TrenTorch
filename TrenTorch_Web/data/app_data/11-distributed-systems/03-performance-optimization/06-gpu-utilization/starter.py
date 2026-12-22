def busy_time(kernels: list, window_start: float, window_end: float) -> float:
    """
    Time inside [window_start, window_end] when at least one kernel (start, end)
    is running. Overlaps count once; parts outside the window are ignored.
    """
    # TODO: clip to the window, sort by start, sweep
    pass


def solve(kernels: list, window_start: float, window_end: float) -> float:
    """busy_time / window length, a float between 0 and 1."""
    # TODO
    pass
