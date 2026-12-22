def schedule(stages: int, microbatches: int) -> list:
    """
    Forward pass only. Stage s runs micro-batch b at time step s + b.

    Returns:
        A list with one entry per time step; each entry is the list of
        (stage, microbatch) pairs running then, sorted by stage.
    """
    # TODO
    pass


def solve(stages: int, microbatches: int) -> int:
    """Total number of time steps."""
    # TODO
    pass


def bubble_fraction(stages: int, microbatches: int) -> float:
    """Idle device-slots divided by all stages * total_steps device-slots."""
    # TODO
    pass
