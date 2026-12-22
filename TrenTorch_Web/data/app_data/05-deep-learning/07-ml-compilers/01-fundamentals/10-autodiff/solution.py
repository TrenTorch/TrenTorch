import math

_ARITY = {"add": 2, "sub": 2, "mul": 2, "exp": 1, "relu": 1}


def solve(program, inputs):
    values = dict(inputs)
    for out, op, *args in program:
        if op not in _ARITY:
            raise ValueError(f"unknown op {op!r}")
        a = values[args[0]]
        b = values[args[1]] if len(args) > 1 else None
        if op == "add":
            values[out] = a + b
        elif op == "sub":
            values[out] = a - b
        elif op == "mul":
            values[out] = a * b
        elif op == "exp":
            values[out] = math.exp(a)
        else:
            values[out] = max(a, 0.0)

    grad = {program[-1][0]: 1.0}

    def push(name, amount):
        grad[name] = grad.get(name, 0.0) + amount

    for out, op, *args in reversed(program):
        g = grad.get(out, 0.0)
        if g == 0.0:
            continue
        if op == "add":
            push(args[0], g)
            push(args[1], g)
        elif op == "sub":
            push(args[0], g)
            push(args[1], -g)
        elif op == "mul":
            push(args[0], g * values[args[1]])
            push(args[1], g * values[args[0]])
        elif op == "exp":
            push(args[0], g * values[out])
        else:
            push(args[0], g if values[args[0]] > 0 else 0.0)
    return {name: grad.get(name, 0.0) for name in inputs}
