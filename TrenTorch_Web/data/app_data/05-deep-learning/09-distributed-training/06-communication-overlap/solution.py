def solve(compute, comm, overlap=True):
    if not compute:
        return 0.0
    if not overlap:
        return float(sum(compute) + sum(comm))
    compute_end = 0.0
    comm_end = 0.0
    for c, k in zip(compute, comm):
        compute_end += c
        comm_end = max(compute_end, comm_end) + k
    return float(comm_end)


def exposed_comm(compute, comm):
    return solve(compute, comm, True) - float(sum(compute))
