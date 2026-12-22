def ring_time(n: int, size: float, bandwidth: float, latency: float) -> float:
    """2 * (n - 1) * (latency + size / n / bandwidth); 0 for n = 1."""
    # TODO
    pass


def tree_time(n: int, size: float, bandwidth: float, latency: float) -> float:
    """2 * ceil(log2 n) * (latency + size / bandwidth); 0 for n = 1."""
    # TODO
    pass


def solve(n: int, size: float, bandwidth: float, latency: float) -> str:
    """'ring' or 'tree', whichever is faster; 'ring' on a tie."""
    # TODO
    pass
