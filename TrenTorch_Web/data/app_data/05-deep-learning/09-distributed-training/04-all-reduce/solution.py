def ring_time(n, size, bandwidth, latency):
    if n <= 1:
        return 0.0
    return 2 * (n - 1) * (latency + size / n / bandwidth)


def tree_time(n, size, bandwidth, latency):
    if n <= 1:
        return 0.0
    depth = (n - 1).bit_length()
    return 2 * depth * (latency + size / bandwidth)


def solve(n, size, bandwidth, latency):
    if ring_time(n, size, bandwidth, latency) <= tree_time(n, size, bandwidth, latency):
        return "ring"
    return "tree"
