def gemm_intensity(M, N, K, itemsize):
    return 2 * M * N * K / ((M * K + K * N + M * N) * itemsize)


def elementwise_intensity(flops_per_elem, itemsize, inputs=1):
    return flops_per_elem / ((inputs + 1) * itemsize)


def solve(intensity, ridge):
    return "compute" if intensity >= ridge else "memory"
