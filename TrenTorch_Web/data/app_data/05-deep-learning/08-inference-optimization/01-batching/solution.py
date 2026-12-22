def solve(arrivals, max_batch, max_wait):
    batches = []
    i, n = 0, len(arrivals)
    while i < n:
        t0 = arrivals[i]
        members = [i]
        j = i + 1
        while j < n and len(members) < max_batch and arrivals[j] <= t0 + max_wait:
            members.append(j)
            j += 1
        close = arrivals[members[-1]] if len(members) == max_batch else t0 + max_wait
        batches.append((close, members))
        i = j
    return batches


def latencies(arrivals, batches, service_time):
    result = [0.0] * len(arrivals)
    for close, members in batches:
        for i in members:
            result[i] = close + service_time - arrivals[i]
    return result
