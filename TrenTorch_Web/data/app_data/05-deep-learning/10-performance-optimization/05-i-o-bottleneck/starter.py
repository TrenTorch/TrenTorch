def throughput(stages: dict) -> float:
    """min over stages of rate * workers; 0.0 for no stages. stages: name -> (rate, workers)."""
    # TODO
    pass


def bottleneck(stages: dict) -> str:
    """The stage with the lowest rate * workers (ties: alphabetical). ValueError for no stages."""
    # TODO
    pass


def utilization(stages: dict) -> dict:
    """name -> throughput / (rate * workers); {} for no stages."""
    # TODO
    pass
