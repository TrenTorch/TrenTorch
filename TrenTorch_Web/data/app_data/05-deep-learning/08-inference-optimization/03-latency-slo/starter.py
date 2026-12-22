def percentile(latencies: list, p: float):
    """Nearest-rank percentile: sort, rank = ceil(p / 100 * n) (at least 1), value at that 1-based rank."""
    # TODO
    pass


def compliance(latencies: list, slo: float) -> float:
    """The fraction of latencies that are <= slo."""
    # TODO
    pass


def solve(latencies: list, slo: float, p: float = 99) -> dict:
    """{"percentile": value at p, "compliance": fraction <= slo, "met": percentile <= slo}"""
    # TODO
    pass
