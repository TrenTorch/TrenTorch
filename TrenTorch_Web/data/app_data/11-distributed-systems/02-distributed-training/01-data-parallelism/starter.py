import numpy as np


def local_gradient(w: np.ndarray, X: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Gradient of mean((X @ w - y) ** 2) with respect to w: (2/n) * X.T @ (X @ w - y)."""
    # TODO
    pass


def solve(w: np.ndarray, X: np.ndarray, y: np.ndarray, workers: int) -> np.ndarray:
    """
    Split the rows into `workers` contiguous equal shards, compute the
    gradient on each shard, and return the average of the shard gradients.
    Raise ValueError if len(X) is not divisible by workers.
    """
    # TODO
    pass
