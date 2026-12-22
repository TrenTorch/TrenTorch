def solve(n, k):
    checkpoints = (n + k - 1) // k
    return {
        "checkpoints": checkpoints,
        "peak_memory": checkpoints + min(k, n),
        "recomputed": n - checkpoints,
    }


def best_k(n):
    best, best_peak = 1, None
    for k in range(1, n + 1):
        peak = (n + k - 1) // k + min(k, n)
        if best_peak is None or peak < best_peak:
            best, best_peak = k, peak
    return best


def slowdown(n, k):
    recomputed = n - (n + k - 1) // k
    return (n + recomputed + 2 * n) / (3 * n)
