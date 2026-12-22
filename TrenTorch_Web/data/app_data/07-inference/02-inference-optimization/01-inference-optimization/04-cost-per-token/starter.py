def tokens_per_hour(tokens_per_sec: float, utilization: float = 1.0) -> float:
    """tokens_per_sec * 3600 * utilization"""
    # TODO
    pass


def cost_per_million(gpu_hourly: float, tokens_per_sec: float, utilization: float = 1.0) -> float:
    """Dollars per million tokens."""
    # TODO
    pass


def solve(gpu_hourly: float, prefill_tps: float, decode_tps: float, input_tokens: float, output_tokens: float, utilization: float = 1.0) -> float:
    """
    Dollar cost of one request alone on the GPU.
    time = input_tokens / prefill_tps + output_tokens / decode_tps (seconds);
    cost = time / utilization * gpu_hourly / 3600
    """
    # TODO
    pass
