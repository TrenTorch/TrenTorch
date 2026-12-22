def speedup(t1: float, tn: float) -> float:
    """t1 / tn"""
    # TODO
    pass


def scaling_efficiency(t1: float, tn: float, n: int) -> float:
    """speedup / n"""
    # TODO
    pass


def amdahl(serial_fraction: float, n: float) -> float:
    """1 / (s + (1 - s) / n)"""
    # TODO
    pass


def mfu(model_flops_per_token: float, tokens_per_second: float, peak_flops_per_gpu: float, n_gpus: int) -> float:
    """model_flops_per_token * tokens_per_second / (peak_flops_per_gpu * n_gpus)"""
    # TODO
    pass


def solve(t1: float, tn: float, n: int) -> dict:
    """{"speedup": ..., "efficiency": ...}"""
    # TODO
    pass
