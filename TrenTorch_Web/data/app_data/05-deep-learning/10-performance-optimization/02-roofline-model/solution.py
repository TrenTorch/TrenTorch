def attainable(flops, bytes_, peak_flops, bandwidth):
    if bytes_ == 0:
        return float(peak_flops)
    return float(min(peak_flops, bandwidth * flops / bytes_))


def bound(flops, bytes_, peak_flops, bandwidth):
    return "compute" if bytes_ * peak_flops <= flops * bandwidth else "memory"


def min_time(flops, bytes_, peak_flops, bandwidth):
    return flops / attainable(flops, bytes_, peak_flops, bandwidth)


def solve(kernels, peak_flops, bandwidth):
    return [
        {
            "name": name,
            "bound": bound(f, b, peak_flops, bandwidth),
            "attainable": attainable(f, b, peak_flops, bandwidth),
            "time": min_time(f, b, peak_flops, bandwidth),
        }
        for name, f, b in kernels
    ]
