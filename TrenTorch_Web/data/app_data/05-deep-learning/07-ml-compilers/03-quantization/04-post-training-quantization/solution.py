import numpy as np


def clip_range(values, percentile):
    return float(np.percentile(np.abs(values), percentile))


def fake_quantize(x, clip, bits):
    if clip == 0:
        return np.zeros_like(x, dtype=float)
    levels = 2 ** (bits - 1) - 1
    scale = clip / levels
    q = np.clip(np.rint(x / scale), -levels, levels)
    return q * scale


def best_percentile(values, bits, candidates):
    best, best_error = None, None
    for p in candidates:
        error = float(np.mean((fake_quantize(values, clip_range(values, p), bits) - values) ** 2))
        if best_error is None or error < best_error:
            best, best_error = p, error
    return best
