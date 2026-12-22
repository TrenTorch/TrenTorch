import numpy as np

_OPS = {
    "add": lambda a, b: a + b,
    "sub": lambda a, b: a - b,
    "mul": lambda a, b: a * b,
    "matmul": lambda a, b: a @ b,
    "relu": lambda a: np.maximum(a, 0),
    "transpose": lambda a: a.T,
    "sum": lambda a: a.sum(),
}


def solve(program, inputs):
    """Run a tiny tensor IR with NumPy and return the last value."""
    env = dict(inputs)
    result = None
    for out, op, *args in program:
        if op not in _OPS:
            raise ValueError(f"unknown op {op!r}")
        values = []
        for name in args:
            if name not in env:
                raise ValueError(f"{name!r} has no value yet")
            values.append(env[name])
        result = _OPS[op](*values)
        env[out] = result
    return result
