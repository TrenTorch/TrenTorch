def solve(stages, microbatches):
    schedule = []
    for s in range(stages):
        warmup = min(stages - s - 1, microbatches)
        ops = []
        next_f = next_b = 0
        for _ in range(warmup):
            ops.append(("F", next_f))
            next_f += 1
        for _ in range(microbatches - warmup):
            ops.append(("F", next_f))
            next_f += 1
            ops.append(("B", next_b))
            next_b += 1
        while next_b < microbatches:
            ops.append(("B", next_b))
            next_b += 1
        schedule.append(ops)
    return schedule


def max_in_flight(ops):
    current = peak = 0
    for kind, _ in ops:
        current += 1 if kind == "F" else -1
        peak = max(peak, current)
    return peak
