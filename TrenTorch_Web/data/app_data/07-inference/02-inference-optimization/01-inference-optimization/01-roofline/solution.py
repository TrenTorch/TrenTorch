def ridge_point(peak_flops, bandwidth):
    return peak_flops / bandwidth


def attainable(intensity, peak_flops, bandwidth):
    return float(min(peak_flops, bandwidth * intensity))


def solve(layers, peak_flops, bandwidth):
    out = []
    for name, flops, bytes_ in layers:
        compute = flops / peak_flops
        memory = bytes_ / bandwidth
        out.append((name, "compute" if compute >= memory else "memory", max(compute, memory)))
    return out
