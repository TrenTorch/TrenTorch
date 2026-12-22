def solve(n: int, k: int) -> dict:
    """
    A chain of n layers with a checkpoint at layers 0, k, 2k, ...

    Returns:
        {"checkpoints": ceil(n / k),
         "peak_memory": checkpoints + min(k, n),
         "recomputed": n - checkpoints}
    """
    # TODO
    pass


def best_k(n: int) -> int:
    """The k in 1..n with the smallest peak_memory (the smallest k on a tie)."""
    # TODO
    pass


def slowdown(n: int, k: int) -> float:
    """(n + recomputed + 2n) / (n + 2n): the cost of a step relative to a normal one."""
    # TODO
    pass
