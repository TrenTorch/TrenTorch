def liveness(ops):
    span = {}
    for i, (name, _, _) in enumerate(ops):
        span[name] = (i, i)
    for i, (_, _, inputs) in enumerate(ops):
        for t in inputs:
            if t in span:
                first, last = span[t]
                span[t] = (first, max(last, i))
    return span


def solve(ops, keep=()):
    span = liveness(ops)
    size = {name: s for name, s, _ in ops}
    keep = set(keep)
    current = peak = 0
    for i, (name, s, _) in enumerate(ops):
        current += s
        peak = max(peak, current)
        for t, (_, last) in span.items():
            if last == i and t not in keep:
                current -= size[t]
    return peak
