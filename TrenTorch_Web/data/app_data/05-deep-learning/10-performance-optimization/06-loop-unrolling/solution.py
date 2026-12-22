def cost(n, body, overhead, u=1):
    groups, rest = divmod(n, u)
    return groups * (u * body + overhead) + rest * (body + overhead)


def unrolled_sum(values, u):
    acc = [0] * u
    groups, rest = divmod(len(values), u)
    for g in range(groups):
        for j in range(u):
            acc[j] += values[g * u + j]
    for v in values[groups * u:]:
        acc[0] += v
    total = 0
    for a in acc:
        total += a
    return total


def best_unroll(n, body, overhead, factors):
    return min(factors, key=lambda u: (cost(n, body, overhead, u), u))
