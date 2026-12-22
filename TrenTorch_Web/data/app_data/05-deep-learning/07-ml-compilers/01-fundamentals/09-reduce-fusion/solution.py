def stage_sizes(n, block):
    sizes = [n]
    while sizes[-1] > 1:
        sizes.append((sizes[-1] + block - 1) // block)
    return sizes


def solve(nums, block):
    if not nums:
        return 0
    values = list(nums)
    while len(values) > 1:
        values = [sum(values[k:k + block]) for k in range(0, len(values), block)]
    return values[0]


def launches(n, block):
    return len(stage_sizes(n, block)) - 1
