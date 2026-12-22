import numpy as np


def sparsity_at(step, total_steps, final, initial=0.0):
    t = min(max(step, 0), total_steps)
    return final + (initial - final) * (1 - t / total_steps) ** 3


def solve(w, final, steps):
    current = np.array(w, dtype=float if w.dtype.kind in "iu" else w.dtype, copy=True)
    counts = []
    for t in range(1, steps + 1):
        k = int(sparsity_at(t, steps, final) * w.size + 1e-9)
        order = np.argsort(np.abs(current).ravel(), kind="stable")
        flat = current.ravel()
        flat[order[:k]] = 0
        current = flat.reshape(w.shape)
        counts.append(k)
    return current, counts
