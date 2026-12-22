def exit_points(confidences, threshold):
    return [
        next((i for i, c in enumerate(row) if c >= threshold), len(row) - 1)
        for row in confidences
    ]


def expected_cost(exits, costs):
    return sum(costs[e] for e in exits) / len(exits)


def solve(confidences, threshold, costs):
    if not confidences:
        return {"exits": [], "mean_cost": 0.0, "speedup": 1.0}
    exits = exit_points(confidences, threshold)
    mean = expected_cost(exits, costs)
    return {"exits": exits, "mean_cost": mean, "speedup": costs[-1] / mean}
