import time

import numpy as np


def solve(slow_fn, fast_fn, args=(), repeats=5, timer=time.perf_counter):
    slow_result = slow_fn(*args)
    fast_result = fast_fn(*args)

    def best_time(fn):
        best = None
        for _ in range(repeats):
            start = timer()
            fn(*args)
            elapsed = timer() - start
            if best is None or elapsed < best:
                best = elapsed
        return best

    slow = best_time(slow_fn)
    fast = best_time(fast_fn)
    if isinstance(slow_result, np.ndarray) or isinstance(fast_result, np.ndarray):
        same = bool(np.array_equal(slow_result, fast_result))
    else:
        same = bool(slow_result == fast_result)
    return {
        "slow": slow,
        "fast": fast,
        "speedup": slow / fast if fast else float("inf"),
        "same_result": same,
    }
