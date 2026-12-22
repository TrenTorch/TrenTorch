import numpy as np


def sparsity(w):
    return float(np.mean(w == 0))


def magnitude_mask(w, target):
    k = int(target * w.size + 1e-9)
    order = np.argsort(np.abs(w).ravel(), kind="stable")
    keep = np.ones(w.size, dtype=bool)
    keep[order[:k]] = False
    return keep.reshape(w.shape)


def solve(w, target):
    return w * magnitude_mask(w, target)
