import math


def step_time(params: float, tokens: float, peak_flops: float, bandwidth: float, itemsize: float) -> float:
    """max(2 * params * tokens / peak_flops, params * itemsize / bandwidth)"""
    # TODO
    pass


def bound(params: float, tokens: float, peak_flops: float, bandwidth: float, itemsize: float) -> str:
    """'compute' if the compute time >= the memory time, else 'memory'."""
    # TODO
    pass


def crossover_tokens(peak_flops: float, bandwidth: float, itemsize: float) -> int:
    """The smallest whole number of tokens per pass that is compute bound (use ceil(x - 1e-9))."""
    # TODO
    pass


def solve(params: float, prompt_tokens: float, batch: float, peak_flops: float, bandwidth: float, itemsize: float) -> dict:
    """{"prefill": (time, bound), "decode_step": (time, bound)}"""
    # TODO
    pass
