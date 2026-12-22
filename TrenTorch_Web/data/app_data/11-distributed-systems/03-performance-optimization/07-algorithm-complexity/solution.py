def crossover(cost_a, cost_b, limit):
    if not cost_a(limit) < cost_b(limit):
        return None
    n = limit
    while n > 1 and cost_a(n - 1) < cost_b(n - 1):
        n -= 1
    return n


def fastest(n, costs):
    return min(costs, key=lambda name: (costs[name](n), name))
