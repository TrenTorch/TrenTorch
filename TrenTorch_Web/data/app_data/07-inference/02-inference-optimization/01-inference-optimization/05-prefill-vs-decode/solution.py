import math


def step_time(params, tokens, peak_flops, bandwidth, itemsize):
    return max(2 * params * tokens / peak_flops, params * itemsize / bandwidth)


def bound(params, tokens, peak_flops, bandwidth, itemsize):
    compute = 2 * params * tokens / peak_flops
    memory = params * itemsize / bandwidth
    return "compute" if compute >= memory else "memory"


def crossover_tokens(peak_flops, bandwidth, itemsize):
    return math.ceil(peak_flops * itemsize / (2 * bandwidth) - 1e-9)


def solve(params, prompt_tokens, batch, peak_flops, bandwidth, itemsize):
    return {
        "prefill": (
            step_time(params, prompt_tokens, peak_flops, bandwidth, itemsize),
            bound(params, prompt_tokens, peak_flops, bandwidth, itemsize),
        ),
        "decode_step": (
            step_time(params, batch, peak_flops, bandwidth, itemsize),
            bound(params, batch, peak_flops, bandwidth, itemsize),
        ),
    }
