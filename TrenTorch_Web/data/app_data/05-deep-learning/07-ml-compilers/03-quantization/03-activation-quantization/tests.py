import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
ActivationObserver = _module.ActivationObserver


def test_statement_example():
    obs = ActivationObserver()
    obs.observe(np.array([0.0, 2.0, 4.0]))
    obs.observe(np.array([-1.0, 1.0]))
    scale, zp = obs.qparams()
    assert scale == pytest.approx(5 / 255)
    assert zp == 51
    assert list(obs.quantize(np.array([10.0]))) == [255]


def test_no_observation_is_an_error():
    obs = ActivationObserver()
    with pytest.raises(RuntimeError):
        obs.qparams()
    with pytest.raises(RuntimeError):
        obs.quantize(np.array([1.0]))


def test_first_batch_sets_the_range():
    obs = ActivationObserver()
    obs.observe(np.array([1.0, 3.0]))
    assert (obs.lo, obs.hi) == (1.0, 3.0)


def test_min_max_widens_and_never_shrinks():
    obs = ActivationObserver()
    obs.observe(np.array([-1.0, 5.0]))
    obs.observe(np.array([0.0, 1.0]))
    assert (obs.lo, obs.hi) == (-1.0, 5.0)
    obs.observe(np.array([-3.0, 2.0]))
    assert (obs.lo, obs.hi) == (-3.0, 5.0)


def test_moving_average():
    obs = ActivationObserver(momentum=0.9)
    obs.observe(np.array([0.0, 10.0]))
    obs.observe(np.array([0.0, 20.0]))
    assert obs.lo == pytest.approx(0.0)
    assert obs.hi == pytest.approx(11.0)
    obs.observe(np.array([-10.0, 10.0]))
    assert obs.lo == pytest.approx(-1.0)
    assert obs.hi == pytest.approx(10.9)


def test_zero_is_part_of_the_range():
    obs = ActivationObserver()
    obs.observe(np.array([2.0, 6.0]))
    scale, zp = obs.qparams()
    assert zp == 0
    assert scale == pytest.approx(6 / 255)
    assert obs.quantize(np.array([0.0]))[0] == 0


def test_negative_only_range():
    obs = ActivationObserver()
    obs.observe(np.array([-6.0, -2.0]))
    scale, zp = obs.qparams()
    assert zp == 255
    assert obs.quantize(np.array([-6.0]))[0] == 0


def test_constant_zero_activations():
    obs = ActivationObserver()
    obs.observe(np.zeros(4))
    assert obs.qparams() == (1.0, 0)


def test_clipping_outside_the_calibrated_range():
    obs = ActivationObserver()
    obs.observe(np.array([0.0, 1.0]))
    q = obs.quantize(np.array([-5.0, 0.5, 100.0]))
    assert list(q) == [0, 128, 255] or list(q) == [0, 127, 255]
    assert q[0] == 0 and q[2] == 255


def test_error_inside_the_range_is_half_a_step():
    obs = ActivationObserver()
    rng = np.random.default_rng(0)
    obs.observe(np.array([-2.0, 6.0]))
    scale, zp = obs.qparams()
    x = rng.uniform(-2, 6, size=1000)
    q = obs.quantize(x)
    assert np.abs((q - zp) * scale - x).max() <= scale / 2 + 1e-9


def test_input_is_not_modified():
    obs = ActivationObserver()
    x = np.array([1.0, -2.0])
    obs.observe(x)
    obs.quantize(x)
    assert list(x) == [1.0, -2.0]


def test_one_outlier_stretches_a_min_max_range_but_less_a_moving_average():
    plain, ema = ActivationObserver(), ActivationObserver(momentum=0.9)
    for obs in (plain, ema):
        for _ in range(20):
            obs.observe(np.array([0.0, 1.0]))
        obs.observe(np.array([0.0, 100.0]))
    assert plain.hi == 100.0
    assert ema.hi < 12
