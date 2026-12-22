import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
evaluate = _module.evaluate
solve = _module.solve


def numeric_derivative(expr, var, env, h=1e-6):
    hi, lo = dict(env), dict(env)
    hi[var] += h
    lo[var] -= h
    return (evaluate(expr, hi) - evaluate(expr, lo)) / (2 * h)


def gen(rng, depth):
    if depth == 0 or rng.random() < 0.25:
        return rng.choice(["x", "y", 1, 2, 3, 0.5])
    kind = rng.choice(["+", "-", "*", "^"])
    if kind == "^":
        return ("^", gen(rng, depth - 1), rng.randint(0, 3))
    return (kind, gen(rng, depth - 1), gen(rng, depth - 1))


def test_evaluate():
    assert evaluate(("+", ("*", 3, ("^", "x", 2)), ("*", 2, "x")), {"x": 5}) == 85
    assert evaluate(("-", "x", "y"), {"x": 5, "y": 7}) == -2
    assert evaluate(7, {}) == 7
    assert evaluate(("^", 2, 10), {}) == 1024
    assert evaluate(("^", "x", 0), {"x": 0}) == 1


def test_evaluate_missing_variable():
    with pytest.raises(KeyError):
        evaluate(("+", "x", "y"), {"x": 1})


def test_statement_example():
    expr = ("+", ("*", 3, ("^", "x", 2)), ("*", 2, "x"))
    assert evaluate(solve(expr, "x"), {"x": 5}) == 32
    assert solve("y", "x") == 0
    assert solve("x", "x") == 1


def test_leaves_are_exact():
    assert solve(5, "x") == 0
    assert solve(2.5, "x") == 0
    assert solve("z", "x") == 0
    assert solve("x", "x") == 1


def test_derivative_of_a_constant_expression_is_zero():
    assert evaluate(solve(("*", 3, ("+", 4, 5)), "x"), {}) == 0
    assert solve(("^", "y", 0), "x") == 0


def test_the_variable_decides():
    expr = ("*", "x", "y")
    assert evaluate(solve(expr, "x"), {"x": 2, "y": 7}) == 7
    assert evaluate(solve(expr, "y"), {"x": 2, "y": 7}) == 2


def test_power_rule():
    assert evaluate(solve(("^", "x", 3), "x"), {"x": 2}) == 12
    assert evaluate(solve(("^", "x", 1), "x"), {"x": 9}) == 1
    assert evaluate(solve(("^", "x", 0), "x"), {"x": 9}) == 0


def test_chain_inside_a_power():
    expr = ("^", ("+", ("*", 2, "x"), 1), 3)       # (2x + 1)^3 -> 6 (2x + 1)^2
    for x in (-1.5, 0.0, 2.0):
        assert evaluate(solve(expr, "x"), {"x": x}) == pytest.approx(6 * (2 * x + 1) ** 2)


def test_product_rule_on_three_factors():
    expr = ("*", ("*", "x", "x"), "x")
    for x in (-2.0, 1.0, 3.0):
        assert evaluate(solve(expr, "x"), {"x": x}) == pytest.approx(3 * x * x)


def test_second_derivative():
    expr = ("^", "x", 4)
    d2 = solve(solve(expr, "x"), "x")
    assert evaluate(d2, {"x": 3}) == 108


def test_random_expressions_against_finite_differences():
    rng = random.Random(5)
    for _ in range(200):
        expr = gen(rng, 4)
        env = {"x": rng.uniform(0.5, 1.5), "y": rng.uniform(0.5, 1.5)}
        for var in ("x", "y"):
            exact = evaluate(solve(expr, var), env)
            approx = numeric_derivative(expr, var, env)
            assert exact == pytest.approx(approx, rel=1e-4, abs=1e-4)


def test_input_is_not_modified():
    expr = ("*", "x", ("+", "x", 1))
    copy = ("*", "x", ("+", "x", 1))
    solve(expr, "x")
    assert expr == copy
