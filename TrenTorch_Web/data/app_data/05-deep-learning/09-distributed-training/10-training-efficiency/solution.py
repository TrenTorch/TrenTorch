def speedup(t1, tn):
    return t1 / tn


def scaling_efficiency(t1, tn, n):
    return speedup(t1, tn) / n


def amdahl(serial_fraction, n):
    return 1.0 / (serial_fraction + (1.0 - serial_fraction) / n)


def mfu(model_flops_per_token, tokens_per_second, peak_flops_per_gpu, n_gpus):
    return model_flops_per_token * tokens_per_second / (peak_flops_per_gpu * n_gpus)


def solve(t1, tn, n):
    return {"speedup": speedup(t1, tn), "efficiency": scaling_efficiency(t1, tn, n)}
