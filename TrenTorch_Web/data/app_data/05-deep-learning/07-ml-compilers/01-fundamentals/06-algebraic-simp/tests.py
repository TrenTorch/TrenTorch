import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def evaluate(e, env):
    if isinstance(e, tuple):
        a, b = evaluate(e[1], env), evaluate(e[2], env)
        return a + b if e[0] == "+" else a - b if e[0] == "-" else a * b
    return env[e] if isinstance(e, str) else e


def size(e):
    return 1 + size(e[1]) + size(e[2]) if isinstance(e, tuple) else 1


def test_statement_examples():
    assert solve(("+", "x", 0)) == "x"
    assert solve(("*", ("+", "x", 0), 1)) == "x"
    assert solve(("*", "y", ("-", 3, 3))) == 0
    assert solve(("+", ("*", 2, 3), "x")) == ("+", 6, "x")
    assert solve(("-", ("+", "a", "b"), ("+", "a", "b"))) == 0


def test_identity_rules_on_each_side():
    assert solve(("+", 0, "x")) == "x"
    assert solve(("-", "x", 0)) == "x"
    assert solve(("*", "x", 1)) == "x"
    assert solve(("*", 1, "x")) == "x"


def test_zero_rules():
    assert solve(("*", "x", 0)) == 0
    assert solve(("*", 0, ("+", "x", "y"))) == 0
    assert solve(("-", "x", "x")) == 0


def test_zero_minus_a_is_not_rewritten():
    assert solve(("-", 0, "x")) == ("-", 0, "x")


def test_constant_folding():
    assert solve(("+", 2, 3)) == 5
    assert solve(("-", 2, 5)) == -3
    assert solve(("*", ("+", 1, 2), ("-", 10, 6))) == 12
    assert solve(("+", 0.5, 0.25)) == 0.75


def test_floats_equal_to_zero_and_one_count():
    assert solve(("*", "x", 1.0)) == "x"
    assert solve(("+", "x", 0.0)) == "x"


def test_nothing_to_do_is_returned_as_is():
    e = ("+", ("*", "a", "b"), ("-", "c", "d"))
    assert solve(e) == e
    assert solve("x") == "x"
    assert solve(7) == 7


def test_differing_subtrees_are_not_cancelled():
    assert solve(("-", ("+", "a", "b"), ("+", "b", "a"))) == ("-", ("+", "a", "b"), ("+", "b", "a"))


def test_simplified_children_enable_the_rule_above():
    assert solve(("-", ("*", "x", 1), ("+", "x", 0))) == 0
    assert solve(("+", ("*", "x", 0), ("*", "y", 1))) == "y"


def test_input_is_not_modified():
    e = ("+", ("*", "x", 1), 0)
    copy = ("+", ("*", "x", 1), 0)
    solve(e)
    assert e == copy


def gen(rng, depth):
    if depth == 0 or rng.random() < 0.25:
        return rng.choice(["x", "y", "z", 0, 1, 2, 3, -1])
    return (rng.choice("+-*"), gen(rng, depth - 1), gen(rng, depth - 1))


def test_random_expressions_keep_their_value_and_never_grow():
    rng = random.Random(7)
    for _ in range(400):
        e = gen(rng, 5)
        s = solve(e)
        assert size(s) <= size(e)
        for _ in range(3):
            env = {k: rng.randint(-5, 5) for k in "xyz"}
            assert evaluate(s, env) == evaluate(e, env)


def test_result_is_a_fixed_point():
    rng = random.Random(8)
    for _ in range(400):
        s = solve(gen(rng, 5))
        assert solve(s) == s


def test_deep_expression_does_not_recurse():
    e = "x"
    for _ in range(5000):
        e = ("+", e, 0)
    assert solve(e) == "x"
    e = "x"
    for i in range(5000):
        e = ("*", 1, e) if i % 2 else ("+", e, "y")
    assert solve(e) != "x"
