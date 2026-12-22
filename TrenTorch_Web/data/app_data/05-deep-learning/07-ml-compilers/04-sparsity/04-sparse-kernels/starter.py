import numpy as np


def to_csr(dense: np.ndarray):
    """(data, indices, indptr) as Python lists; indptr has rows + 1 entries."""
    # TODO
    pass


def to_dense(csr, ncols: int) -> np.ndarray:
    """The dense array of shape (rows, ncols)."""
    # TODO
    pass


def spmv(csr, x: np.ndarray) -> np.ndarray:
    """Matrix times vector, touching only the stored non-zeros."""
    # TODO
    pass


def nnz(csr) -> int:
    """Number of stored values."""
    # TODO
    pass
