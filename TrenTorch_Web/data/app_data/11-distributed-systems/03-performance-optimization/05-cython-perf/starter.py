import time

import numpy as np


def solve(slow_fn, fast_fn, args=(), repeats=5, timer=time.perf_counter):
    """
    Benchmark slow_fn against fast_fn.

    1. Warm-up: call slow_fn(*args) then fast_fn(*args) once, untimed, and keep
       the two results.
    2. Time slow_fn(*args) `repeats` times, then fast_fn(*args) `repeats` times:
       call timer() before and after each call. Keep the minimum per function.

    Returns:
        {"slow": best slow time, "fast": best fast time,
         "speedup": slow / fast (float("inf") if fast == 0),
         "same_result": whether the two warm-up results are equal
                        (np.array_equal for arrays, == otherwise)}
    """
    # TODO
    pass
