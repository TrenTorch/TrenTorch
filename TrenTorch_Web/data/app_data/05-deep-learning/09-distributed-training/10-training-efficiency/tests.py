import pytest

from _load import load_solution

_module = load_solution(__file__)
speedup = _module.speedup
scaling_efficiency = _module.scaling_efficiency
amdahl = _module.amdahl
mfu = _module.mfu
solve = _module.solve


def test_statement_examples():
    assert speedup(100.0, 15.0) == pytest.approx(6.6667, abs=1e-3)
    assert scaling_efficiency(100.0, 15.0, 8) == pytest.approx(0.8333, abs=1e-3)
    assert amdahl(0.05, 8) == pytest.approx(5.9259, abs=1e-3)
    assert amdahl(0.05, 10 ** 9) == pytest.approx(20.0, abs=1e-3)
    assert mfu(6 * 7e9, 3000, 312e12, 1) == pytest.approx(0.4038, abs=1e-3)


def test_perfect_scaling():
    assert speedup(80.0, 10.0) == 8.0
    assert scaling_efficiency(80.0, 10.0, 8) == 1.0


def test_no_speedup_at_all():
    assert scaling_efficiency(10.0, 10.0, 4) == 0.25
    assert speedup(10.0, 10.0) == 1.0


def test_superlinear_scaling_is_allowed():
    assert scaling_efficiency(100.0, 10.0, 8) > 1.0


def test_amdahl_extremes():
    for n in (1, 2, 64, 1000):
        assert amdahl(0.0, n) == pytest.approx(n)
        assert amdahl(1.0, n) == pytest.approx(1.0)
    assert amdahl(0.3, 1) == pytest.approx(1.0)


def test_amdahl_never_beats_the_limit():
    for s in (0.01, 0.05, 0.2, 0.5):
        for n in (2, 16, 1024, 10 ** 6):
            assert amdahl(s, n) < 1 / s + 1e-12
            assert amdahl(s, n) <= n + 1e-12


def test_amdahl_grows_with_n_but_slows_down():
    values = [amdahl(0.1, n) for n in range(1, 40)]
    assert values == sorted(values)
    gains = [b - a for a, b in zip(values, values[1:])]
    assert gains == sorted(gains, reverse=True)


def test_mfu_formula():
    assert mfu(1e9, 1e5, 1e14, 2) == pytest.approx(0.5)
    assert mfu(1e9, 1e5, 1e14, 1) == pytest.approx(1.0)
    assert mfu(0.0, 1e5, 1e14, 8) == 0.0


def test_mfu_with_a_cluster():
    flops = 6 * 70e9
    assert mfu(flops, 400_000, 989e12, 512) == pytest.approx(flops * 400_000 / (989e12 * 512))
    assert 0.3 < mfu(flops, 400_000, 989e12, 512) < 0.4


def test_more_gpus_at_the_same_throughput_lowers_the_mfu():
    assert mfu(1e9, 1e5, 1e14, 4) < mfu(1e9, 1e5, 1e14, 2)


def test_solve():
    out = solve(100.0, 15.0, 8)
    assert set(out) == {"speedup", "efficiency"}
    assert out["speedup"] == pytest.approx(100 / 15)
    assert out["efficiency"] == pytest.approx(100 / 15 / 8)
