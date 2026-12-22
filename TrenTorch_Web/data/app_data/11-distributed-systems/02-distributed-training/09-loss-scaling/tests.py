import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
LossScaler = _module.LossScaler


def good():
    return np.array([1.0, 2.0], dtype=np.float16)


def bad():
    return np.array([1.0, np.inf], dtype=np.float16)


def test_defaults():
    s = LossScaler()
    assert s.scale == 1024.0


def test_scale_loss():
    assert LossScaler(scale=8.0).scale_loss(0.5) == 4.0


def test_statement_example():
    s = LossScaler(scale=1024.0, growth_interval=2)
    assert s.update(good()) is True and s.scale == 1024.0
    assert s.update(good()) is True and s.scale == 2048.0
    assert s.update(np.array([np.inf], dtype=np.float16)) is False and s.scale == 1024.0


def test_overflow_backs_off_and_skips():
    s = LossScaler(scale=1024.0)
    assert s.update(bad()) is False
    assert s.scale == 512.0
    assert s.update(bad()) is False
    assert s.scale == 256.0


def test_nan_counts_as_overflow():
    s = LossScaler()
    assert s.update(np.array([np.nan, 1.0], dtype=np.float16)) is False
    assert s.scale == 512.0
    assert s.update(np.array([-np.inf], dtype=np.float16)) is False


def test_growth_after_the_interval():
    s = LossScaler(scale=100.0, growth_interval=3)
    assert [s.update(good()) for _ in range(2)] == [True, True]
    assert s.scale == 100.0
    s.update(good())
    assert s.scale == 200.0
    s.update(good())
    s.update(good())
    assert s.scale == 200.0
    s.update(good())
    assert s.scale == 400.0


def test_overflow_resets_the_good_step_counter():
    s = LossScaler(scale=100.0, growth_interval=3)
    s.update(good())
    s.update(good())
    s.update(bad())
    assert s.scale == 50.0
    s.update(good())
    s.update(good())
    assert s.scale == 50.0
    s.update(good())
    assert s.scale == 100.0


def test_custom_factors():
    s = LossScaler(scale=10.0, growth_factor=3.0, backoff_factor=0.1, growth_interval=1)
    s.update(good())
    assert s.scale == pytest.approx(30.0)
    s.update(bad())
    assert s.scale == pytest.approx(3.0)


def test_underflow_is_avoided_by_scaling():
    tiny = 1e-8
    assert np.float16(tiny) == 0
    s = LossScaler(scale=1024.0)
    scaled = np.array([tiny * s.scale], dtype=np.float16)
    assert scaled[0] != 0
    assert s.unscale(scaled)[0] == pytest.approx(tiny, rel=0.05)


def test_unscale_gives_float32_and_does_not_change_the_input():
    s = LossScaler(scale=4.0)
    g = np.array([8.0, 2.0], dtype=np.float16)
    out = s.unscale(g)
    assert out.dtype == np.float32
    assert list(out) == [2.0, 0.5]
    assert list(g) == [8.0, 2.0]


def test_unscale_does_not_underflow_in_half_precision():
    s = LossScaler(scale=65536.0)
    g = np.array([6e-5], dtype=np.float16)       # a tiny but representable scaled value
    assert s.unscale(g)[0] > 0
    assert s.unscale(g)[0] == pytest.approx(float(g[0]) / 65536.0, rel=1e-4)


def test_scale_is_not_changed_by_scale_loss_or_unscale():
    s = LossScaler(scale=64.0)
    s.scale_loss(3.0)
    s.unscale(good())
    assert s.scale == 64.0


def test_a_long_run_settles_near_the_overflow_point():
    s = LossScaler(scale=1.0, growth_interval=2)
    limit = 1000.0
    for _ in range(200):
        grads = np.array([s.scale * 0.01], dtype=np.float32)
        grads[0] = np.inf if s.scale > limit else grads[0]
        s.update(grads)
    assert limit / 2 <= s.scale <= limit * 2
