import pytest

from _load import load_solution

_module = load_solution(__file__)
ridge_point = _module.ridge_point
attainable = _module.attainable
solve = _module.solve

PEAK, BW = 100e12, 2e12


def test_statement_examples():
    assert ridge_point(PEAK, BW) == 50.0
    assert attainable(10, PEAK, BW) == pytest.approx(20e12)
    out = solve([("gemm", 1e12, 1e9), ("norm", 1e8, 1e9)], PEAK, BW)
    assert [(n, b) for n, b, _ in out] == [("gemm", "compute"), ("norm", "memory")]
    assert out[0][2] == pytest.approx(0.01) and out[1][2] == pytest.approx(0.0005)


def test_attainable_rises_then_is_flat():
    values = [attainable(i, PEAK, BW) for i in (1, 10, 25, 50, 100, 1000)]
    assert values == sorted(values)
    assert values[3] == values[4] == values[5] == PEAK


def test_at_the_ridge_point_both_limits_are_equal():
    assert attainable(ridge_point(PEAK, BW), PEAK, BW) == pytest.approx(PEAK)


def test_a_tie_is_compute_bound():
    out = solve([("x", 50.0, 1.0)], PEAK, BW)
    assert out[0][1] == "compute"
    assert out[0][2] == pytest.approx(50 / PEAK)


def test_zero_bytes_is_compute_bound():
    out = solve([("pure", 1e9, 0)], PEAK, BW)
    assert out[0][1] == "compute" and out[0][2] == pytest.approx(1e9 / PEAK)


def test_time_is_the_slower_resource():
    for flops, bytes_ in [(1e9, 1e8), (1e12, 1e9), (5e11, 1e10), (1e6, 1e6)]:
        (_, _, t), = solve([("k", flops, bytes_)], PEAK, BW)
        assert t == pytest.approx(max(flops / PEAK, bytes_ / BW))


def test_a_faster_chip_does_not_help_a_memory_bound_layer():
    (_, b1, t1), = solve([("n", 1e8, 1e9)], PEAK, BW)
    (_, b2, t2), = solve([("n", 1e8, 1e9)], 4 * PEAK, BW)
    assert b1 == b2 == "memory" and t1 == pytest.approx(t2)


def test_order_and_empty():
    out = solve([("c", 1, 1), ("a", 1, 1), ("b", 1, 1)], PEAK, BW)
    assert [n for n, _, _ in out] == ["c", "a", "b"]
    assert solve([], PEAK, BW) == []
