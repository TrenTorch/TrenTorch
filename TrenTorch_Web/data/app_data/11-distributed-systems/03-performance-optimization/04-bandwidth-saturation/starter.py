def ridge_point(peak_flops: float, peak_bandwidth: float) -> float:
    """The arithmetic intensity (FLOP/byte) where compute and memory limits are equal."""
    # TODO
    pass


def solve(flops: float, bytes_moved: float, peak_flops: float, peak_bandwidth: float) -> dict:
    """
    Roofline analysis of one kernel.

    Returns a dict with
      "intensity": flops / bytes_moved
      "time": max(flops / peak_flops, bytes_moved / peak_bandwidth)
      "bound": "memory" if the data movement takes strictly longer, else "compute"
      "bandwidth_utilization": (bytes_moved / time) / peak_bandwidth
      "compute_utilization": (flops / time) / peak_flops
    """
    # TODO
    pass
