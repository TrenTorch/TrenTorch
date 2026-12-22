def latency(b: int, fixed: float, per_item: float) -> float:
    """fixed + per_item * b"""
    # TODO
    pass


def throughput(b: int, fixed: float, per_item: float) -> float:
    """b / latency(b)"""
    # TODO
    pass


def best_batch(fixed: float, per_item: float, slo: float, max_batch: int) -> int:
    """The largest b in 1..max_batch with latency <= slo (tolerance 1e-9), or 0."""
    # TODO
    pass


def solve(fixed: float, per_item: float, slo: float, max_batch: int) -> dict:
    """{"batch", "latency", "throughput"}; {"batch": 0, "latency": None, "throughput": 0.0} if infeasible."""
    # TODO
    pass
