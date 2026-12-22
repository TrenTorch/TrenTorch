def solve(arrivals: list, max_batch: int, max_wait: float) -> list:
    """
    Dynamic batching. arrivals are sorted times; requests are numbered by position.

    A batch opens at the first request not yet batched (time t0) and takes the
    following requests that arrive at or before t0 + max_wait, up to max_batch.
    It closes at its last arrival if it is full, else at t0 + max_wait.

    Returns:
        [(close_time, [indices]), ...] in order.
    """
    # TODO
    pass


def latencies(arrivals: list, batches: list, service_time: float) -> list:
    """Per request, in request order: close_time + service_time - arrival."""
    # TODO
    pass
