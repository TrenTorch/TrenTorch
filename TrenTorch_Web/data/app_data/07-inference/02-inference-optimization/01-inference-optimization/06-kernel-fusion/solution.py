def unfused_bytes(n_elems, ops, itemsize):
    return ops * 2 * n_elems * itemsize


def fused_bytes(n_elems, itemsize):
    return 2 * n_elems * itemsize


def solve(n_elems, ops, itemsize, bandwidth):
    unfused = unfused_bytes(n_elems, ops, itemsize)
    fused = fused_bytes(n_elems, itemsize)
    saved = unfused - fused
    return {
        "unfused_bytes": unfused,
        "fused_bytes": fused,
        "saved_bytes": saved,
        "time_saved": saved / bandwidth,
        "speedup": unfused / fused,
    }
