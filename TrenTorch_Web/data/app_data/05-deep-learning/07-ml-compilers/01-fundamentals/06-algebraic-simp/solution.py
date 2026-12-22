def _is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def _combine(op, a, b):
    if _is_num(a) and _is_num(b):
        return a + b if op == "+" else a - b if op == "-" else a * b
    if op == "+":
        if _is_num(b) and b == 0:
            return a
        if _is_num(a) and a == 0:
            return b
    elif op == "-":
        if _is_num(b) and b == 0:
            return a
        if a == b:
            return 0
    else:
        if _is_num(b) and b == 1:
            return a
        if _is_num(a) and a == 1:
            return b
        if (_is_num(a) and a == 0) or (_is_num(b) and b == 0):
            return 0
    return (op, a, b)


def solve(expr):
    """Simplify bottom-up with an explicit stack."""
    done = []
    stack = [(expr, False)]
    while stack:
        node, ready = stack.pop()
        if isinstance(node, tuple):
            if ready:
                right = done.pop()
                left = done.pop()
                done.append(_combine(node[0], left, right))
            else:
                stack.append((node, True))
                stack.append((node[2], False))
                stack.append((node[1], False))
        else:
            done.append(node)
    return done[0]
