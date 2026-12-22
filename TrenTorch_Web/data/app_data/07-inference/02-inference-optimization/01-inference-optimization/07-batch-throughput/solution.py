import math


def latency(b, fixed, per_item):
    return fixed + per_item * b


def throughput(b, fixed, per_item):
    return b / latency(b, fixed, per_item)


def best_batch(fixed, per_item, slo, max_batch):
    if slo < fixed:
        return 0
    b = min(max_batch, math.floor((slo - fixed) / per_item + 1e-9))
    return b if b >= 1 else 0


def solve(fixed, per_item, slo, max_batch):
    b = best_batch(fixed, per_item, slo, max_batch)
    if b == 0:
        return {"batch": 0, "latency": None, "throughput": 0.0}
    return {"batch": b, "latency": latency(b, fixed, per_item), "throughput": throughput(b, fixed, per_item)}
