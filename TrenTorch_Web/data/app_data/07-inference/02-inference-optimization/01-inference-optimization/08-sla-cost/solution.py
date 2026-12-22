import math


def _batch(fixed, per_item, slo, max_batch):
    if slo < fixed:
        return 0
    b = min(max_batch, math.floor((slo - fixed) / per_item + 1e-9))
    return b if b >= 1 else 0


def solve(options, rps, slo):
    best = None
    for name, (hourly, fixed, per_item, max_batch) in options.items():
        b = _batch(fixed, per_item, slo, max_batch)
        if b == 0:
            continue
        per_gpu = b / (fixed + per_item * b)
        gpus = max(1, math.ceil(rps / per_gpu - 1e-9))
        cost = gpus * hourly
        key = (cost, name)
        if best is None or key < best[0]:
            best = (key, (name, b, gpus, float(cost)))
    return None if best is None else best[1]
