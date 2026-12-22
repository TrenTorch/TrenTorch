def tokens_per_hour(tokens_per_sec, utilization=1.0):
    return tokens_per_sec * 3600 * utilization


def cost_per_million(gpu_hourly, tokens_per_sec, utilization=1.0):
    return gpu_hourly / tokens_per_hour(tokens_per_sec, utilization) * 1_000_000


def solve(gpu_hourly, prefill_tps, decode_tps, input_tokens, output_tokens, utilization=1.0):
    seconds = input_tokens / prefill_tps + output_tokens / decode_tps
    return seconds / utilization * gpu_hourly / 3600
