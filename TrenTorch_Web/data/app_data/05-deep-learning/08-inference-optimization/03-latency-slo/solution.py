import math


def percentile(latencies, p):
    ordered = sorted(latencies)
    rank = max(1, math.ceil(p / 100 * len(ordered) - 1e-9))
    return ordered[rank - 1]


def compliance(latencies, slo):
    return sum(1 for x in latencies if x <= slo) / len(latencies)


def solve(latencies, slo, p=99):
    value = percentile(latencies, p)
    return {"percentile": value, "compliance": compliance(latencies, slo), "met": value <= slo}
