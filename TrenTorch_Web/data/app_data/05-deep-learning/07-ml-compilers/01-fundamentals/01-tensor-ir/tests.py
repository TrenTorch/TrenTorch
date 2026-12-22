import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def rng(seed=0):
    return np.random.default_rng(seed)


def test_matmul_add_relu_pipeline():
    r = rng(1)
    x, w, b = r.normal(size=(4, 3)), r.normal(size=(3, 2)), r.normal(size=2)
    program = [["h", "matmul", "x", "w"], ["a", "add", "h", "b"], ["y", "relu", "a"]]
    out = solve(program, {"x": x, "w": w, "b": b})
    assert np.allclose(out, np.maximum(x @ w + b, 0))


def test_each_op_alone():
    r = rng(2)
    a, b = r.normal(size=(3, 3)), r.normal(size=(3, 3))
    env = {"a": a, "b": b}
    assert np.allclose(solve([["o", "add", "a", "b"]], env), a + b)
    assert np.allclose(solve([["o", "sub", "a", "b"]], env), a - b)
    assert np.allclose(solve([["o", "mul", "a", "b"]], env), a * b)
    assert np.allclose(solve([["o", "matmul", "a", "b"]], env), a @ b)
    assert np.allclose(solve([["o", "relu", "a"]], env), np.maximum(a, 0))
    assert np.allclose(solve([["o", "transpose", "a"]], env), a.T)
    assert np.isclose(solve([["o", "sum", "a"]], env), a.sum())


def test_transpose_of_a_rectangular_matrix():
    a = np.arange(6.0).reshape(2, 3)
    out = solve([["t", "transpose", "a"]], {"a": a})
    assert out.shape == (3, 2)
    assert np.array_equal(out, a.T)


def test_broadcasting():
    a = np.ones((2, 3))
    b = np.array([1.0, 2.0, 3.0])
    assert np.allclose(solve([["o", "add", "a", "b"]], {"a": a, "b": b}), a + b)


def test_a_name_can_be_reused():
    x = np.array([1.0, -2.0, 3.0])
    program = [["t", "relu", "x"], ["t", "add", "t", "t"], ["t", "mul", "t", "x"]]
    assert np.allclose(solve(program, {"x": x}), (np.maximum(x, 0) * 2) * x)


def test_returns_the_last_statement_not_the_biggest():
    a = np.array([1.0, 2.0])
    out = solve([["big", "add", "a", "a"], ["small", "sum", "a"]], {"a": a})
    assert np.isclose(out, 3.0)


def test_inputs_are_not_modified():
    x = np.array([1.0, -1.0])
    inputs = {"x": x}
    solve([["x", "relu", "x"], ["y", "add", "x", "x"]], inputs)
    assert list(inputs) == ["x"]
    assert np.array_equal(inputs["x"], [1.0, -1.0])


def test_unknown_op():
    with pytest.raises(ValueError):
        solve([["o", "softmax", "a"]], {"a": np.zeros(2)})


def test_undefined_name():
    with pytest.raises(ValueError):
        solve([["o", "add", "a", "nope"]], {"a": np.zeros(2)})
    with pytest.raises(ValueError):
        solve([["o", "add", "later", "a"], ["later", "relu", "a"]], {"a": np.zeros(2)})


def test_a_long_program():
    x = np.array([0.5])
    program = [["v0", "add", "x", "x"]] + [[f"v{i}", "add", f"v{i - 1}", "x"] for i in range(1, 1000)]
    assert np.allclose(solve(program, {"x": x}), x * 1001)
