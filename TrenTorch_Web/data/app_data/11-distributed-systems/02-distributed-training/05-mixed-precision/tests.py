import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
naive_fp16_step = _module.naive_fp16_step


def test_one_step_values_and_dtypes():
    w = np.array([1.0, 2.0], dtype=np.float32)
    g = np.array([0.5, -0.25], dtype=np.float16)
    master, half = solve(w, g, 0.1)
    assert master.dtype == np.float32 and half.dtype == np.float16
    assert np.allclose(master, [0.95, 2.025])
    assert np.array_equal(half, master.astype(np.float16))


def test_inputs_are_not_modified():
    w = np.array([1.0, 2.0], dtype=np.float32)
    g = np.array([0.5, 0.5], dtype=np.float16)
    solve(w, g, 0.1)
    assert np.array_equal(w, [1.0, 2.0]) and np.array_equal(g, np.array([0.5, 0.5], dtype=np.float16))
    h = np.array([1.0], dtype=np.float16)
    naive_fp16_step(h, np.array([0.5], dtype=np.float16), 0.1)
    assert h[0] == 1.0


def test_small_updates_accumulate_in_the_master_copy():
    w = np.array([1.0], dtype=np.float32)
    g = np.array([0.1], dtype=np.float16)
    for _ in range(100):
        w, half = solve(w, g, 0.001)
    assert abs(float(w[0]) - 0.99) < 1e-4
    assert half[0] != np.float16(1.0)


def test_the_naive_step_loses_small_updates():
    h = np.array([1.0], dtype=np.float16)
    g = np.array([0.1], dtype=np.float16)
    for _ in range(100):
        h = naive_fp16_step(h, g, 0.001)
    assert h[0] == np.float16(1.0)


def test_naive_step_dtype_and_large_updates():
    h = np.array([1.0, 2.0], dtype=np.float16)
    g = np.array([1.0, 1.0], dtype=np.float16)
    out = naive_fp16_step(h, g, 0.5)
    assert out.dtype == np.float16
    assert np.array_equal(out, np.array([0.5, 1.5], dtype=np.float16))


def test_master_is_more_accurate_than_naive_over_many_steps():
    rng = np.random.default_rng(0)
    w32 = rng.normal(size=50).astype(np.float32)
    w16 = w32.astype(np.float16)
    exact = w32.astype(np.float64)
    for _ in range(300):
        g = (rng.normal(size=50) * 0.05).astype(np.float16)
        w32, _ = solve(w32, g, 0.001)
        w16 = naive_fp16_step(w16, g, 0.001)
        exact -= 0.001 * g.astype(np.float64)
    assert np.abs(w32 - exact).max() < 1e-5
    assert np.abs(w16.astype(np.float64) - exact).max() > 10 * np.abs(w32 - exact).max()


def test_the_gradient_is_widened_before_the_multiplication():
    # lr * grad is 1e-8 here: below the smallest float16 (6e-8), but fine in float32.
    w = np.array([0.0], dtype=np.float32)
    g = np.array([0.01], dtype=np.float16)
    master, _ = solve(w, g, 1e-6)
    assert master[0] != 0.0
    assert master[0] == pytest.approx(-1e-8, rel=1e-2)


def test_multidimensional_weights():
    w = np.ones((3, 4), dtype=np.float32)
    g = np.full((3, 4), 2.0, dtype=np.float16)
    master, half = solve(w, g, 0.25)
    assert master.shape == half.shape == (3, 4)
    assert np.allclose(master, 0.5)
