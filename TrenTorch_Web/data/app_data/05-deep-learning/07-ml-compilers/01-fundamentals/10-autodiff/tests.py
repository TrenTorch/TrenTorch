import math
import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def forward(program, inputs):
    v = dict(inputs)
    for out, op, *a in program:
        if op == "add":
            v[out] = v[a[0]] + v[a[1]]
        elif op == "sub":
            v[out] = v[a[0]] - v[a[1]]
        elif op == "mul":
            v[out] = v[a[0]] * v[a[1]]
        elif op == "exp":
            v[out] = math.exp(v[a[0]])
        else:
            v[out] = max(v[a[0]], 0.0)
    return v[program[-1][0]]


def numeric(program, inputs, h=1e-6):
    grads = {}
    for name in inputs:
        hi, lo = dict(inputs), dict(inputs)
        hi[name] += h
        lo[name] -= h
        grads[name] = (forward(program, hi) - forward(program, lo)) / (2 * h)
    return grads


def close(a, b):
    assert a.keys() == b.keys()
    for k in a:
        assert a[k] == pytest.approx(b[k], rel=1e-4, abs=1e-5), (k, a[k], b[k])


def test_statement_example():
    program = [["h", "mul", "x", "w"], ["y", "add", "h", "b"]]
    assert solve(program, {"x": 3.0, "w": 2.0, "b": 1.0}) == {"x": 2.0, "w": 3.0, "b": 1.0}


def test_a_value_used_twice_adds_up():
    assert solve([["y", "mul", "x", "x"]], {"x": 3.0}) == {"x": 6.0}
    assert solve([["y", "add", "x", "x"]], {"x": 3.0}) == {"x": 2.0}


def test_sub_and_its_sign():
    assert solve([["y", "sub", "a", "b"]], {"a": 5.0, "b": 2.0}) == {"a": 1.0, "b": -1.0}


def test_exp():
    out = solve([["y", "exp", "x"]], {"x": 1.5})
    assert out["x"] == pytest.approx(math.exp(1.5))


def test_relu_on_both_sides():
    assert solve([["y", "relu", "x"]], {"x": 2.0}) == {"x": 1.0}
    assert solve([["y", "relu", "x"]], {"x": -2.0}) == {"x": 0.0}
    assert solve([["y", "relu", "x"]], {"x": 0.0}) == {"x": 0.0}


def test_unused_inputs_have_zero_gradient():
    out = solve([["y", "mul", "a", "a"]], {"a": 2.0, "unused": 9.0})
    assert out == {"a": 4.0, "unused": 0.0}


def test_gradient_is_of_the_last_statement_only():
    program = [["big", "mul", "x", "x"], ["y", "add", "x", "x"]]
    assert solve(program, {"x": 4.0}) == {"x": 2.0}


def test_chain_rule():
    program = [["a", "mul", "x", "x"], ["b", "exp", "a"], ["y", "sub", "b", "x"]]
    x = 0.7
    out = solve(program, {"x": x})
    assert out["x"] == pytest.approx(2 * x * math.exp(x * x) - 1)


def test_a_small_network():
    program = [
        ["h1", "mul", "x", "w1"],
        ["h2", "add", "h1", "b1"],
        ["a", "relu", "h2"],
        ["o", "mul", "a", "w2"],
        ["loss", "mul", "o", "o"],
    ]
    inputs = {"x": 1.5, "w1": 0.8, "b1": -0.1, "w2": 2.0}
    close(solve(program, inputs), numeric(program, inputs))


def test_dead_branch_through_relu():
    program = [["h", "mul", "x", "w"], ["a", "relu", "h"], ["y", "mul", "a", "a"]]
    out = solve(program, {"x": 2.0, "w": -1.0})
    assert out == {"x": 0.0, "w": 0.0}


def test_random_programs_against_finite_differences():
    rng = random.Random(6)
    for _ in range(100):
        names = ["x0", "x1", "x2"]
        inputs = {n: rng.uniform(0.2, 1.5) for n in names}
        program = []
        for i in range(rng.randint(1, 12)):
            op = rng.choice(["add", "sub", "mul", "relu", "exp"])
            arity = 1 if op in ("relu", "exp") else 2
            args = [rng.choice(names) for _ in range(arity)]
            out = f"t{i}"
            program.append([out, op, *args])
            names.append(out)
        # keep numbers small enough for exp to stay finite
        if any(abs(v) > 1e6 for v in [forward(program, inputs)]):
            continue
        close(solve(program, inputs), numeric(program, inputs))


def test_unknown_op():
    with pytest.raises(ValueError):
        solve([["y", "log", "x"]], {"x": 1.0})


def test_long_program():
    program = [["v0", "add", "x", "x"]] + [["v%d" % i, "add", "v%d" % (i - 1), "x"] for i in range(1, 1000)]
    assert solve(program, {"x": 1.0}) == {"x": 1001.0}
