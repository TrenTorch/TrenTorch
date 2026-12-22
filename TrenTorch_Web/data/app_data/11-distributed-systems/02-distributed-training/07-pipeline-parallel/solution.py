def schedule(stages, microbatches):
    steps = [[] for _ in range(stages + microbatches - 1)]
    for s in range(stages):
        for b in range(microbatches):
            steps[s + b].append((s, b))
    return steps


def solve(stages, microbatches):
    return stages + microbatches - 1


def bubble_fraction(stages, microbatches):
    total = solve(stages, microbatches)
    return 1 - (stages * microbatches) / (stages * total)
