import numpy as np


def compute_exit_distribution(lambdas, q):
    """
    Convert step hazards into categorical exit PMF, CDF, and Q-exit step choices.

    Args:
        lambdas: array of shape (B, T_max) with probabilities in [0, 1]
        q: threshold in (0, 1]

    Returns:
        (pmf, cdf, exit_steps):
            pmf: shape (B, T_max)
            cdf: shape (B, T_max)
            exit_steps: integer array of shape (B,) with 1-indexed step counts
    """
    # TODO: Compute survival-weighted exit PMF, cumulative CDF, and first step crossing q.
    pass
