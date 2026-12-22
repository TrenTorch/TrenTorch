def ridge_point(peak_flops, peak_bandwidth):
    return peak_flops / peak_bandwidth


def solve(flops, bytes_moved, peak_flops, peak_bandwidth):
    compute_time = flops / peak_flops
    memory_time = bytes_moved / peak_bandwidth
    time = max(compute_time, memory_time)
    return {
        "intensity": flops / bytes_moved,
        "time": time,
        "bound": "memory" if memory_time > compute_time else "compute",
        "bandwidth_utilization": (bytes_moved / time) / peak_bandwidth,
        "compute_utilization": (flops / time) / peak_flops,
    }
