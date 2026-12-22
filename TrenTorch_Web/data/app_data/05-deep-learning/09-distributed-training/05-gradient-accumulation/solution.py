def solve(grads, sizes):
    total = grads[0] * sizes[0]
    for g, n in zip(grads[1:], sizes[1:]):
        total = total + g * n
    return total / sum(sizes)


def scale_loss(loss, accum_steps):
    return loss / accum_steps


def optimizer_steps(micro_batches, accum_steps):
    return (micro_batches + accum_steps - 1) // accum_steps
