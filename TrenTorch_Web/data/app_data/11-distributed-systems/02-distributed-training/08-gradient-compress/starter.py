import numpy as np


def quantize(grad: np.ndarray, bits: int):
    """
    Symmetric uniform quantization.
    levels = 2 ** (bits - 1) - 1, scale = max(abs(grad)) / levels (1.0 if all zeros),
    q = np.rint(grad / scale) as integers.

    Returns:
        (q, scale)
    """
    # TODO
    pass


def dequantize(q: np.ndarray, scale: float) -> np.ndarray:
    """q * scale as floats."""
    # TODO
    pass


def top_k(grad: np.ndarray, k: int):
    """
    The k entries with the largest absolute value (ties: the lower index first).

    Returns:
        (indices, values), with the indices in increasing order.
    """
    # TODO
    pass
