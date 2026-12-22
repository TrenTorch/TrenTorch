import math


def cost_per_1k(gpu_hourly, rps, utilization=1.0):
    return gpu_hourly / (rps * utilization * 3600) * 1000


def min_gpus(rps_needed, per_gpu_rps, headroom=0.0):
    return max(1, math.ceil(rps_needed * (1 + headroom) / per_gpu_rps - 1e-9))


def cheapest(options, rps_needed, headroom=0.0):
    best = None
    for name, (hourly, per_gpu) in options.items():
        gpus = min_gpus(rps_needed, per_gpu, headroom)
        key = (gpus * hourly, name)
        if best is None or key < best[0]:
            best = (key, (name, gpus, gpus * hourly))
    return best[1]
