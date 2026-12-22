import math


def young_daly(ckpt_cost, mtbf):
    return math.sqrt(2 * ckpt_cost * mtbf)


def overhead(interval, ckpt_cost, mtbf):
    return ckpt_cost / interval + interval / (2 * mtbf)


def solve(total_steps, ckpt_every, fail_after):
    pending = set(fail_after)
    executed = progress = last_ckpt = 0
    while progress < total_steps:
        executed += 1
        progress += 1
        if progress % ckpt_every == 0:
            last_ckpt = progress
        if executed in pending:
            pending.discard(executed)
            progress = last_ckpt
    return executed
