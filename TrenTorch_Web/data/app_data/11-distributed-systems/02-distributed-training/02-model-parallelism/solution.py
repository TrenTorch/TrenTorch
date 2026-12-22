def groups_needed(costs, limit):
    groups = 1
    current = 0
    for c in costs:
        if c > limit:
            return None
        if current + c > limit:
            groups += 1
            current = c
        else:
            current += c
    return groups


def solve(costs, devices):
    lo, hi = max(costs), sum(costs)
    while lo < hi:
        mid = (lo + hi) // 2
        if groups_needed(costs, mid) <= devices:
            hi = mid
        else:
            lo = mid + 1
    return lo
