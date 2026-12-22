def gemm_intensity(M: int, N: int, K: int, itemsize: int) -> float:
    """2*M*N*K / ((M*K + K*N + M*N) * itemsize)"""
    # TODO
    pass


def elementwise_intensity(flops_per_elem: float, itemsize: int, inputs: int = 1) -> float:
    """flops_per_elem / ((inputs + 1) * itemsize)"""
    # TODO
    pass


def solve(intensity: float, ridge: float) -> str:
    """'compute' if intensity >= ridge else 'memory'."""
    # TODO
    pass
