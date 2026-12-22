import math


def solve(options: dict, rps: float, slo: float):
    """
    options: name -> (hourly, fixed, per_item, max_batch).
    Per type: batch = largest b <= max_batch with fixed + per_item * b <= slo (tolerance 1e-9),
    throughput = b / (fixed + per_item * b), gpus = ceil(rps / throughput - 1e-9) (at least 1),
    cost = gpus * hourly.

    Returns (name, batch, gpus, cost) for the cheapest type (ties: name order), or None if no type meets the SLO.
    """
    # TODO
    pass
