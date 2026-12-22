import pytest

from _load import load_solution

_module = load_solution(__file__)
attainable = _module.attainable
bound = _module.bound
min_time = _module.min_time
solve = _module.solve

PEAK, BW = 100e12, 2e12


def test_statement_examples():
    assert attainable(1e9, 1e8, PEAK, BW) == pytest.approx(20e12)
    assert bound(1e9, 1e8, PEAK, BW) == "memory"
    assert bound(1e12, 1e9, PEAK, BW) == "compute"
    assert min_time(1e9, 1e8, PEAK, BW) == pytest.approx(5e-5)


def test_the_roof_is_flat_above_the_ridge_point():
    assert attainable(1e12, 1e9, PEAK, BW) == PEAK
    assert attainable(1e15, 1e9, PEAK, BW) == PEAK


def test_exactly_at_the_ridge_point():
    assert bound(50.0, 1.0, PEAK, BW) == "compute"
    assert attainable(50.0, 1.0, PEAK, BW) == pytest.approx(PEAK)
    assert bound(49.9, 1.0, PEAK, BW) == "memory"


def test_zero_bytes_is_compute_bound():
    assert bound(1e9, 0, PEAK, BW) == "compute"
    assert attainable(1e9, 0, PEAK, BW) == PEAK
    assert min_time(1e9, 0, PEAK, BW) == pytest.approx(1e9 / PEAK)


def test_time_is_the_slower_resource():
    for flops, bytes_ in [(1e9, 1e8), (1e12, 1e9), (5e11, 1e10), (1e6, 1e6)]:
        expected = max(flops / PEAK, bytes_ / BW)
        assert min_time(flops, bytes_, PEAK, BW) == pytest.approx(expected)


def test_attainable_grows_with_intensity_then_stops():
    values = [attainable(i * 1e6, 1e6, PEAK, BW) for i in (1, 5, 10, 25, 50, 100, 200)]
    assert values == sorted(values)
    assert values[-1] == values[-2] == PEAK


def test_a_faster_chip_does_not_help_a_memory_bound_kernel():
    t1 = min_time(1e9, 1e8, PEAK, BW)
    t2 = min_time(1e9, 1e8, 4 * PEAK, BW)
    assert t1 == pytest.approx(t2)
    assert min_time(1e9, 1e8, PEAK, 2 * BW) < t1


def test_a_faster_memory_does_not_help_a_compute_bound_kernel():
    t1 = min_time(1e12, 1e9, PEAK, BW)
    assert min_time(1e12, 1e9, PEAK, 4 * BW) == pytest.approx(t1)
    assert min_time(1e12, 1e9, 4 * PEAK, BW) < t1


def test_solve_keeps_order_and_fields():
    kernels = [("gemm", 1e12, 1e9), ("relu", 1e8, 1e9), ("bias", 1e7, 0)]
    out = solve(kernels, PEAK, BW)
    assert [k["name"] for k in out] == ["gemm", "relu", "bias"]
    assert [k["bound"] for k in out] == ["compute", "memory", "compute"]
    assert out[1]["attainable"] == pytest.approx(0.2e12)
    assert out[1]["time"] == pytest.approx(1e8 / 0.2e12)
    assert set(out[0]) == {"name", "bound", "attainable", "time"}


def test_solve_empty():
    assert solve([], PEAK, BW) == []


def test_results_are_floats():
    assert isinstance(attainable(1, 1, 1, 1), float)
    assert isinstance(min_time(1, 1, 1, 1), float)
