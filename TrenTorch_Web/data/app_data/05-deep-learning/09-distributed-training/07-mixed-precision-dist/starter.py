import numpy as np


def local_decisions(rank_grads: list) -> list:
    """For each worker: True if its own gradient is finite (it would step by itself)."""
    # TODO
    pass


def global_overflow(rank_grads: list) -> bool:
    """True if any worker has an inf or nan in its gradient."""
    # TODO
    pass


def solve(rank_grads: list):
    """
    (False, None) if there is a global overflow, else (True, the mean of the gradients as a new array).
    """
    # TODO
    pass
