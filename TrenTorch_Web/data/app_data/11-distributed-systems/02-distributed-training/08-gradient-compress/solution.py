import numpy as np


def quantize(grad, bits):
    levels = 2 ** (bits - 1) - 1
    peak = float(np.max(np.abs(grad)))
    scale = peak / levels if peak > 0 else 1.0
    q = np.rint(grad / scale).astype(np.int64)
    return q, scale


def dequantize(q, scale):
    return q * scale


def top_k(grad, k):
    order = np.argsort(-np.abs(grad), kind="stable")
    indices = np.sort(order[:k])
    return indices, grad[indices]
