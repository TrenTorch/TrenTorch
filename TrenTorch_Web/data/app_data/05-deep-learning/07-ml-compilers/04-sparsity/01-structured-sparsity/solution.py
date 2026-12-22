import numpy as np


def _groups(w, m):
    if w.shape[-1] % m:
        raise ValueError("the last axis must be a multiple of m")
    return w.reshape(-1, m)


def prune_nm(w, n, m):
    groups = _groups(w, m)
    order = np.argsort(-np.abs(groups), axis=1, kind="stable")
    keep = np.zeros(groups.shape, dtype=bool)
    np.put_along_axis(keep, order[:, :n], True, axis=1)
    return (groups * keep).reshape(w.shape)


def is_nm_sparse(w, n, m):
    groups = _groups(w, m)
    return bool(((groups != 0).sum(axis=1) <= n).all())
