import numpy as np


def prune_nm(w: np.ndarray, n: int, m: int) -> np.ndarray:
    """
    Keep the n largest |w| in every group of m consecutive weights along the
    last axis (ties: lower index), set the rest to 0. New array.
    Raise ValueError if the last axis is not a multiple of m.
    """
    # TODO
    pass


def is_nm_sparse(w: np.ndarray, n: int, m: int) -> bool:
    """True if every group of m along the last axis has at most n non-zeros."""
    # TODO
    pass
