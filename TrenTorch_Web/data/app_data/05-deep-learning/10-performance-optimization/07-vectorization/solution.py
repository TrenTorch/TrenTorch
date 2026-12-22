def iterations(n, lanes):
    return -(-n // lanes)


def simd_sum(values, lanes):
    if not values:
        return 0
    steps = iterations(len(values), lanes)
    padded = list(values) + [0] * (steps * lanes - len(values))
    acc = [0] * lanes
    for g in range(steps):
        for j in range(lanes):
            acc[j] += padded[g * lanes + j]
    total = 0
    for a in acc:
        total += a
    return total


def speedup(n, lanes):
    if n == 0:
        return 1.0
    return n / iterations(n, lanes)


def padding_waste(n, lanes):
    if n == 0:
        return 0.0
    slots = iterations(n, lanes) * lanes
    return (slots - n) / slots
