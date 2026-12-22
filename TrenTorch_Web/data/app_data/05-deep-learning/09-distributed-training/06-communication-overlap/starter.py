def solve(compute: list, comm: list, overlap: bool = True) -> float:
    """
    Total time until the last all-reduce finishes.
    Compute runs back to back. With overlap, all-reduce i starts at
    max(its gradient is ready, the channel is free); without, communication
    starts after all compute. 0.0 for no layers.
    """
    # TODO
    pass


def exposed_comm(compute: list, comm: list) -> float:
    """The communication time not hidden by compute: solve(compute, comm, True) - sum(compute)."""
    # TODO
    pass
