import numpy as np


def quantize(x, qmin=-128, qmax=127):
    lo = min(float(x.min()), 0.0)
    hi = max(float(x.max()), 0.0)
    scale = (hi - lo) / (qmax - qmin) if hi > lo else 1.0
    zero_point = int(np.clip(np.rint(qmin - lo / scale), qmin, qmax))
    q = np.clip(np.rint(x / scale) + zero_point, qmin, qmax).astype(np.int64)
    return q, scale, zero_point


def dequantize(q, scale, zero_point):
    return (q - zero_point) * scale
