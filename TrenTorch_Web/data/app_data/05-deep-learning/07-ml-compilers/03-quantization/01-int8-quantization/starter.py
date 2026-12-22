import numpy as np


def quantize(x: np.ndarray, qmin: int = -128, qmax: int = 127):
    """
    Affine quantization.
    lo = min(x.min(), 0), hi = max(x.max(), 0)
    scale = (hi - lo) / (qmax - qmin)            (1.0 if hi == lo)
    zero_point = int(clip(rint(qmin - lo / scale), qmin, qmax))
    q = clip(rint(x / scale) + zero_point, qmin, qmax) as integers

    Returns:
        (q, scale, zero_point)
    """
    # TODO
    pass


def dequantize(q: np.ndarray, scale: float, zero_point: int) -> np.ndarray:
    """(q - zero_point) * scale as floats."""
    # TODO
    pass
