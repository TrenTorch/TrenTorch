import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
quantize = _module.quantize
dequantize = _module.dequantize


def test_statement_example():
    q, scale, zp = quantize(np.array([-1.0, 0.0, 3.0]))
    assert scale == pytest.approx(4 / 255)
    assert zp == -64
    assert list(q) == [-128, -64, 127]
    back = dequantize(q, scale, zp)
    assert back[1] == 0.0
    assert back[2] == pytest.approx(3.0, abs=scale)
    assert back[0] == pytest.approx(-1.0, abs=scale)


def test_zero_is_exact():
    rng = np.random.default_rng(0)
    for _ in range(50):
        x = rng.normal(size=100) * rng.uniform(0.1, 10) + rng.uniform(-3, 3)
        x[0] = 0.0
        q, scale, zp = quantize(x)
        assert dequantize(q, scale, zp)[0] == 0.0


def test_error_is_at_most_half_a_step():
    rng = np.random.default_rng(1)
    for qmin, qmax in [(-128, 127), (0, 255), (-8, 7)]:
        x = rng.normal(size=2000) * 3
        q, scale, zp = quantize(x, qmin, qmax)
        assert np.abs(dequantize(q, scale, zp) - x).max() <= scale / 2 + 1e-9
        assert q.min() >= qmin and q.max() <= qmax


def test_range_endpoints_hit_the_ends():
    x = np.array([-2.0, 5.0, 1.0])
    q, scale, zp = quantize(x)
    assert q.min() == -128 and q.max() == 127


def test_all_positive_data_still_includes_zero():
    x = np.array([2.0, 4.0, 6.0])
    q, scale, zp = quantize(x, 0, 255)
    assert zp == 0
    assert scale == pytest.approx(6 / 255)
    assert q[2] == 255


def test_all_negative_data():
    x = np.array([-6.0, -2.0])
    q, scale, zp = quantize(x, 0, 255)
    assert zp == 255
    assert q[0] == 0


def test_all_zeros():
    q, scale, zp = quantize(np.zeros(5))
    assert scale == 1.0
    assert np.all(dequantize(q, scale, zp) == 0.0)


def test_integer_output_and_inputs_untouched():
    x = np.array([0.5, -0.5])
    before = x.copy()
    q, _, _ = quantize(x)
    assert np.issubdtype(q.dtype, np.integer)
    assert np.array_equal(x, before)


def test_zero_point_is_an_int_inside_the_range():
    rng = np.random.default_rng(2)
    for _ in range(30):
        x = rng.normal(size=20) * 5 + rng.uniform(-10, 10)
        _, _, zp = quantize(x)
        assert isinstance(zp, int) and -128 <= zp <= 127


def test_symmetric_data_has_a_zero_point_near_zero():
    x = np.linspace(-1, 1, 101)
    _, _, zp = quantize(x)
    assert abs(zp) <= 1


def test_a_large_array():
    x = np.random.default_rng(3).normal(size=1_000_000)
    q, scale, zp = quantize(x)
    assert q.shape == x.shape
