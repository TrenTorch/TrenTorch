_EXPR = {
    "add": lambda a, b: f"{a} + {b}",
    "sub": lambda a, b: f"{a} - {b}",
    "mul": lambda a, b: f"{a} * {b}",
    "neg": lambda a: f"-{a}",
    "relu": lambda a: f"max({a}, 0)",
}


def solve(program, inputs):
    lines = [f"def kernel({', '.join(inputs)}):"]
    for out, op, *args in program:
        if op not in _EXPR:
            raise ValueError(f"unknown op {op!r}")
        lines.append(f"    {out} = {_EXPR[op](*args)}")
    lines.append(f"    return {program[-1][0]}")
    return "\n".join(lines)


def compile_kernel(source):
    namespace = {}
    exec(source, namespace)
    return namespace["kernel"]
