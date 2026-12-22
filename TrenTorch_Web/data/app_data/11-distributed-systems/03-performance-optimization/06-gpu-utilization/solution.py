def busy_time(kernels, window_start, window_end):
    clipped = []
    for start, end in kernels:
        start, end = max(start, window_start), min(end, window_end)
        if start < end:
            clipped.append((start, end))
    clipped.sort()
    total = 0.0
    covered_until = window_start
    for start, end in clipped:
        begin = max(start, covered_until)
        if end > begin:
            total += end - begin
        covered_until = max(covered_until, end)
    return total


def solve(kernels, window_start, window_end):
    return busy_time(kernels, window_start, window_end) / (window_end - window_start)
