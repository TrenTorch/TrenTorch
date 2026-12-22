import numpy as np


def clip_range(values: np.ndarray, percentile: float) -> float:
    """np.percentile(np.abs(values), percentile)."""
    # TODO
    pass


def fake_quantize(x: np.ndarray, clip: float, bits: int) -> np.ndarray:
    """
    Symmetric quantize then dequantize.
    levels = 2 ** (bits - 1) - 1, scale = clip / levels,
    q = clip(rint(x / scale), -levels, levels), result q * scale.
    If clip == 0 return zeros of the same shape.
    """
    # TODO
    pass


def best_percentile(values: np.ndarray, bits: int, candidates: list) -> float:
    """The candidate whose clip gives the lowest mean squared error (first one on a tie)."""
    # TODO
    pass
