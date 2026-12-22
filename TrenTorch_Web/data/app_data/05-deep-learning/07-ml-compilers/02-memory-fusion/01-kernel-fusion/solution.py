_OPS = {
    "neg": lambda x: -x,
    "relu": lambda x: x if x > 0 else 0,
    "square": lambda x: x * x,
    "inc": lambda x: x + 1,
    "half": lambda x: x / 2,
}


def fuse(ops):
    steps = []
    for name in ops:
        if name not in _OPS:
            raise ValueError(f"unknown op {name!r}")
        steps.append(_OPS[name])

    def fused(x):
        for step in steps:
            x = step(x)
        return x

    return fused


def solve(ops, values):
    f = fuse(ops)
    return [f(v) for v in values]


def traffic_bytes(n, num_ops, itemsize, fused):
    if num_ops == 0:
        return 0
    return 2 * n * itemsize * (1 if fused else num_ops)
