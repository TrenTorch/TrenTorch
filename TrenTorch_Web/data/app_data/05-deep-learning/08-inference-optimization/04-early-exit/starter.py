def exit_points(confidences: list, threshold: float) -> list:
    """
    The exit index chosen for each sample: the first exit with
    confidence >= threshold, else the last exit.
    """
    # TODO
    pass


def expected_cost(exits: list, costs: list) -> float:
    """Average of costs[exit] over the samples (costs[i] = cost up to exit i)."""
    # TODO
    pass


def solve(confidences: list, threshold: float, costs: list) -> dict:
    """
    {"exits": ..., "mean_cost": ..., "speedup": costs[-1] / mean_cost}.
    No samples: {"exits": [], "mean_cost": 0.0, "speedup": 1.0}.
    """
    # TODO
    pass
