def evaluate(expr, env):
    if isinstance(expr, tuple):
        op = expr[0]
        if op == "^":
            return evaluate(expr[1], env) ** expr[2]
        a, b = evaluate(expr[1], env), evaluate(expr[2], env)
        return a + b if op == "+" else a - b if op == "-" else a * b
    if isinstance(expr, str):
        return env[expr]
    return expr


def solve(expr, var):
    if isinstance(expr, tuple):
        op = expr[0]
        if op == "^":
            base, n = expr[1], expr[2]
            if n == 0:
                return 0
            return ("*", ("*", n, ("^", base, n - 1)), solve(base, var))
        a, b = expr[1], expr[2]
        da, db = solve(a, var), solve(b, var)
        if op == "+":
            return ("+", da, db)
        if op == "-":
            return ("-", da, db)
        return ("+", ("*", da, b), ("*", a, db))
    if isinstance(expr, str):
        return 1 if expr == var else 0
    return 0
