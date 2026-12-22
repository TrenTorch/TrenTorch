def attainable(flops: float, bytes_: float, peak_flops: float, bandwidth: float) -> float:
    """min(peak_flops, bandwidth * flops / bytes_); peak_flops when bytes_ == 0."""
    # TODO
    pass


def bound(flops: float, bytes_: float, peak_flops: float, bandwidth: float) -> str:
    """'memory' if intensity < ridge point (peak_flops / bandwidth), else 'compute'."""
    # TODO
    pass


def min_time(flops: float, bytes_: float, peak_flops: float, bandwidth: float) -> float:
    """flops / attainable."""
    # TODO
    pass


def solve(kernels: list, peak_flops: float, bandwidth: float) -> list:
    """[{"name", "bound", "attainable", "time"}, ...] for (name, flops, bytes) kernels, same order."""
    # TODO
    pass
