def solve(requests: list, servers: int, policy: str):
    """
    requests: (arrival, duration) pairs sorted by arrival, assigned in order.
    policy: "round_robin" (i % servers) or "least_loaded" (the server free first,
    lowest number on a tie); anything else raises ValueError.
    A request starts at max(arrival, server_free_time).

    Returns:
        (assignments, finishes): per request, its server and its finish time.
    """
    # TODO
    pass


def mean_latency(requests: list, finishes: list) -> float:
    """Average of finish - arrival; 0.0 for no requests."""
    # TODO
    pass
