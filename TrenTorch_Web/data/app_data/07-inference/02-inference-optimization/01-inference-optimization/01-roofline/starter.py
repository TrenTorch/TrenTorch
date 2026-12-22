def ridge_point(peak_flops: float, bandwidth: float) -> float:
    """peak_flops / bandwidth"""
    # TODO
    pass


def attainable(intensity: float, peak_flops: float, bandwidth: float) -> float:
    """min(peak_flops, bandwidth * intensity)"""
    # TODO
    pass


def solve(layers: list, peak_flops: float, bandwidth: float) -> list:
    """
    layers: (name, flops, bytes).
    Returns (name, bound, time) per layer: time = max(flops / peak, bytes / bandwidth),
    bound = "compute" if the compute time >= the memory time, else "memory".
    """
    # TODO
    pass
