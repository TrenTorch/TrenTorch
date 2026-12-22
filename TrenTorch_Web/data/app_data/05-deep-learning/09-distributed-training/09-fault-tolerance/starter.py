import math


def young_daly(ckpt_cost: float, mtbf: float) -> float:
    """The best checkpoint interval: sqrt(2 * ckpt_cost * mtbf)."""
    # TODO
    pass


def overhead(interval: float, ckpt_cost: float, mtbf: float) -> float:
    """ckpt_cost / interval + interval / (2 * mtbf)"""
    # TODO
    pass


def solve(total_steps: int, ckpt_every: int, fail_after: list) -> int:
    """
    Total steps executed (repeats included). After each step: if progress is a
    multiple of ckpt_every save a checkpoint (progress 0 is one too); then if
    the executed counter is a pending failure count, the failure happens once and
    the progress goes back to the last checkpoint.
    """
    # TODO
    pass
