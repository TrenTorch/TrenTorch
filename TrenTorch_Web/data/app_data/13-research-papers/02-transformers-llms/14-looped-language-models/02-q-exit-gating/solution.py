import numpy as np


def compute_exit_distribution(lambdas, q):
    lambdas = np.asarray(lambdas, dtype=float)
    B, t_max = lambdas.shape

    pmf = np.zeros((B, t_max), dtype=float)
    survival = np.ones((B,), dtype=float)

    for t in range(t_max - 1):
        pmf[:, t] = lambdas[:, t] * survival
        survival = survival * (1.0 - lambdas[:, t])

    pmf[:, -1] = survival
    cdf = np.cumsum(pmf, axis=-1)
    cdf[:, -1] = 1.0

    # First index where CDF >= q (tolerate tiny floating rounding near q)
    hits = cdf >= (float(q) - 1e-12)
    exit_steps = np.argmax(hits, axis=-1) + 1
    return pmf, cdf, exit_steps
