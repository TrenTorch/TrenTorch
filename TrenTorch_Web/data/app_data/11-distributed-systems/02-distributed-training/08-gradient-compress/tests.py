import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
quantize = _module.quantize
dequantize = _module.dequantize
top_k = _module.top_k


def test_statement_example():
    g = np.array([0.5, -1.0, 0.25, 0.0])
    q, scale = quantize(g, 4)
    assert scale == pytest.approx(1 / 7)
    assert list(q) == [4, -7, 2, 0]
    assert np.allclose(dequantize(q, scale), [4 / 7, -1.0, 2 / 7, 0.0])
    indices, values = top_k(g, 2)
    assert list(indices) == [0, 1]
    assert list(values) == [0.5, -1.0]


def test_the_largest_entry_hits_the_top_level():
    g = np.array([0.1, -3.0, 2.0])
    for bits in (2, 4, 8):
        q, scale = quantize(g, bits)
        assert abs(int(q[1])) == 2 ** (bits - 1) - 1
        assert scale == pytest.approx(3.0 / (2 ** (bits - 1) - 1))


def test_values_stay_inside_the_range():
    rng = np.random.default_rng(0)
    g = rng.normal(size=1000)
    for bits in range(2, 9):
        q, _ = quantize(g, bits)
        assert np.abs(q).max() <= 2 ** (bits - 1) - 1


def test_error_is_at_most_half_a_step():
    rng = np.random.default_rng(1)
    g = rng.normal(size=5000)
    for bits in (2, 3, 4, 8):
        q, scale = quantize(g, bits)
        assert np.abs(dequantize(q, scale) - g).max() <= scale / 2 + 1e-12


def test_more_bits_means_less_error():
    rng = np.random.default_rng(2)
    g = rng.normal(size=2000)
    errors = []
    for bits in (2, 4, 6, 8):
        q, scale = quantize(g, bits)
        errors.append(np.abs(dequantize(q, scale) - g).mean())
    assert errors == sorted(errors, reverse=True)


def test_all_zero_gradient():
    q, scale = quantize(np.zeros(5), 4)
    assert scale == 1.0
    assert list(q) == [0] * 5


def test_rounding_is_half_to_even():
    g = np.array([2.5, 1.0, -1.5, -7.0])
    # levels = 7, scale = 1.0, so q is rint of the values themselves
    q, scale = quantize(g, 4)
    assert scale == 1.0
    assert list(q) == [2, 1, -2, -7]


def test_integer_output_and_float_dequantize():
    q, scale = quantize(np.array([1.0, -2.0]), 8)
    assert np.issubdtype(q.dtype, np.integer)
    assert np.issubdtype(np.asarray(dequantize(q, scale)).dtype, np.floating)


def test_input_is_not_modified():
    g = np.array([1.0, -2.0, 0.5])
    before = g.copy()
    quantize(g, 4)
    top_k(g, 2)
    assert np.array_equal(g, before)


def test_top_k_basics():
    g = np.array([0.1, -5.0, 3.0, -0.2, 4.0])
    indices, values = top_k(g, 3)
    assert list(indices) == [1, 2, 4]
    assert list(values) == [-5.0, 3.0, 4.0]


def test_top_k_ties_prefer_the_lower_index():
    g = np.array([2.0, -2.0, 2.0, 1.0])
    indices, values = top_k(g, 2)
    assert list(indices) == [0, 1]
    assert list(values) == [2.0, -2.0]


def test_top_k_edges():
    g = np.array([3.0, 1.0, 2.0])
    indices, values = top_k(g, 0)
    assert len(indices) == 0 and len(values) == 0
    indices, values = top_k(g, 3)
    assert list(indices) == [0, 1, 2]
    indices, values = top_k(g, 10)
    assert list(indices) == [0, 1, 2] and list(values) == [3.0, 1.0, 2.0]


def test_top_k_against_brute_force():
    rng = np.random.default_rng(3)
    for _ in range(100):
        n = int(rng.integers(1, 40))
        g = rng.integers(-5, 6, size=n).astype(float)
        k = int(rng.integers(0, n + 2))
        ranked = sorted(range(n), key=lambda i: (-abs(g[i]), i))
        expected = sorted(ranked[:k])
        indices, values = top_k(g, k)
        assert list(indices) == expected
        assert list(values) == [g[i] for i in expected]


def test_large_gradient():
    rng = np.random.default_rng(4)
    g = rng.normal(size=1_000_000)
    q, scale = quantize(g, 8)
    assert q.shape == g.shape
    indices, values = top_k(g, 1000)
    assert len(indices) == 1000
    assert np.abs(values).min() >= np.sort(np.abs(g))[-1000] - 1e-15
