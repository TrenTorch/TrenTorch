def cost_per_1k(gpu_hourly: float, rps: float, utilization: float = 1.0) -> float:
    """Dollars per 1000 inferences: gpu_hourly / (rps * utilization * 3600) * 1000."""
    # TODO
    pass


def min_gpus(rps_needed: float, per_gpu_rps: float, headroom: float = 0.0) -> int:
    """Smallest whole number of GPUs (at least 1) for rps_needed * (1 + headroom); tolerance 1e-9."""
    # TODO
    pass


def cheapest(options: dict, rps_needed: float, headroom: float = 0.0):
    """
    options: name -> (gpu_hourly, per_gpu_rps).
    Returns (name, gpus, hourly_total) with the lowest gpus * gpu_hourly (ties: name order).
    """
    # TODO
    pass
