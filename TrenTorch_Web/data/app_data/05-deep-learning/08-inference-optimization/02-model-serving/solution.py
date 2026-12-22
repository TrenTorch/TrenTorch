import heapq


def solve(requests, servers, policy):
    if policy not in ("round_robin", "least_loaded"):
        raise ValueError(f"unknown policy {policy!r}")
    free = [0.0] * servers
    heap = [(0.0, s) for s in range(servers)]
    assignments, finishes = [], []
    for i, (arrival, duration) in enumerate(requests):
        if policy == "round_robin":
            s = i % servers
        else:
            _, s = heapq.heappop(heap)
        finish = max(arrival, free[s]) + duration
        free[s] = finish
        if policy == "least_loaded":
            heapq.heappush(heap, (finish, s))
        assignments.append(s)
        finishes.append(finish)
    return assignments, finishes


def mean_latency(requests, finishes):
    if not requests:
        return 0.0
    return sum(f - a for (a, _), f in zip(requests, finishes)) / len(requests)
