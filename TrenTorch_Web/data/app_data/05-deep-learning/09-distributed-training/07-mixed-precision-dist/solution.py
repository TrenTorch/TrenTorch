import numpy as np


def local_decisions(rank_grads):
    return [bool(np.isfinite(g).all()) for g in rank_grads]


def global_overflow(rank_grads):
    return not all(local_decisions(rank_grads))


def solve(rank_grads):
    if global_overflow(rank_grads):
        return False, None
    total = rank_grads[0].astype(np.float64)
    for g in rank_grads[1:]:
        total = total + g
    return True, total / len(rank_grads)
