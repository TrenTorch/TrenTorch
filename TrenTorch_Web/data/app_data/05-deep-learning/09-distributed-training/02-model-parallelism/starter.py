import numpy as np


def column_parallel(x: np.ndarray, W: np.ndarray, parts: int) -> np.ndarray:
    """x @ W with W split into `parts` column blocks (np.array_split); concatenate the outputs."""
    # TODO
    pass


def row_parallel(x: np.ndarray, W: np.ndarray, parts: int) -> np.ndarray:
    """x @ W with W split into row blocks and x into matching column blocks; sum the partial products."""
    # TODO
    pass


def comm_bytes(kind: str, batch: int, d_out: int, parts: int, itemsize: int) -> float:
    """
    Bytes each device receives. "column": (parts - 1) / parts * batch * d_out * itemsize;
    "row": twice that. Any other kind raises ValueError.
    """
    # TODO
    pass
