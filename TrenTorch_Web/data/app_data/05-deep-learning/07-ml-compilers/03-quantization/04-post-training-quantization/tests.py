import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
clip_range = _module.clip_range
fake_quantize = _module.fake_quantize
best_percentile = _module.best_percentile


def data_with_outliers():
    rng = np.random.default_rng(0)
    return np.concatenate([rng.normal(size=10_000), [12.0] * 5])


def mse(v, p, bits):
    return np.mean((fake_quantize(v, clip_range(v, p), bits) - v) ** 2)


def test_clip_range():
    v = np.array([-4.0, 1.0, 2.0, -3.0])
    assert clip_range(v, 100) == 4.0
    assert clip_range(v, 0.0001) == pytest.approx(1.0, abs=1e-3)
    assert clip_range(v, 50) == pytest.approx(np.percentile(np.abs(v), 50))


def test_fake_quantize_values():
    x = np.array([0.0, 0.5, -1.0, 2.0, -3.0])
    out = fake_quantize(x, 1.0, 4)           # levels 7, step 1/7
    assert out[0] == 0
    assert out[2] == pytest.approx(-1.0)
    assert out[3] == pytest.approx(1.0)       # clipped to the range
    assert out[4] == pytest.approx(-1.0)
    assert out[1] == pytest.approx(round(0.5 * 7) / 7)


def test_fake_quantize_zero_clip():
    assert np.array_equal(fake_quantize(np.array([1.0, -2.0]), 0.0, 8), np.zeros(2))


def test_rounding_error_is_half_a_step_inside_the_range():
    x = np.random.default_rng(1).uniform(-2, 2, size=5000)
    for bits in (3, 4, 8):
        step = 2.0 / (2 ** (bits - 1) - 1)
        assert np.abs(fake_quantize(x, 2.0, bits) - x).max() <= step / 2 + 1e-9


def test_values_are_on_the_grid():
    x = np.random.default_rng(2).normal(size=200)
    out = fake_quantize(x, 1.5, 4)
    grid = out / (1.5 / 7)
    assert np.allclose(grid, np.rint(grid))
    assert np.abs(out).max() <= 1.5 + 1e-12


def test_input_is_not_modified():
    x = np.array([0.3, -0.7])
    before = x.copy()
    fake_quantize(x, 1.0, 8)
    assert np.array_equal(x, before)


def test_with_few_bits_outliers_make_the_maximum_a_bad_clip():
    v = data_with_outliers()
    assert mse(v, 99.9, 4) < mse(v, 100, 4) / 3
    assert best_percentile(v, 4, [100, 99.9]) == 99.9
    assert best_percentile(v, 4, [100, 99.9, 99, 95]) in (99.9, 99, 95)


def test_with_many_bits_the_maximum_is_the_best_clip():
    v = data_with_outliers()
    assert mse(v, 100, 8) < mse(v, 99.9, 8)
    assert best_percentile(v, 8, [100, 99.9, 99, 95]) == 100


def test_a_too_small_clip_is_bad_even_without_outliers():
    v = np.random.default_rng(3).uniform(-1, 1, size=5000)
    assert best_percentile(v, 8, [100, 50]) == 100


def test_best_is_really_the_minimum():
    v = data_with_outliers()
    candidates = [100, 99.99, 99.9, 99.5, 99, 95]
    errors = [np.mean((fake_quantize(v, clip_range(v, p), 4) - v) ** 2) for p in candidates]
    assert best_percentile(v, 4, candidates) == candidates[int(np.argmin(errors))]


def test_ties_return_the_first_candidate():
    v = np.array([1.0, -1.0, 1.0, -1.0])
    assert best_percentile(v, 8, [100, 100, 50]) == 100
    assert best_percentile(v, 8, [50, 100]) == 50


def test_large_array():
    v = np.random.default_rng(4).normal(size=1_000_000)
    assert clip_range(v, 99.9) < clip_range(v, 100)
