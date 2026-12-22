import numpy as np


def sparsity(w: np.ndarray) -> float:
    """The fraction of entries that are exactly 0."""
    # TODO
    pass


def magnitude_mask(w: np.ndarray, target: float) -> np.ndarray:
    """
    Boolean mask, True = keep. Remove k = int(target * w.size + 1e-9) weights:
    the smallest |w|, ties by the lower flat index first.
    """
    # TODO
    pass


def solve(w: np.ndarray, target: float) -> np.ndarray:
    """A new array with the removed weights set to 0."""
    # TODO
    pass
