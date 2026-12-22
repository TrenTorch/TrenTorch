import pytest

from _load import load_solution

_module = load_solution(__file__)
ridge_point = _module.ridge_point
solve = _module.solve

PEAK_FLOPS = 19.5e12
PEAK_BW = 1.5e12


def test_ridge_point():
    assert ridge_point(19.5e12, 1.5e12) == pytest.approx(13.0)
    assert ridge_point(100.0, 4.0) == 25.0


def test_vector_add_is_memory_bound():
    r = solve(1e9, 12e9, PEAK_FLOPS, PEAK_BW)
    assert r["bound"] == "memory"
    assert r["intensity"] == pytest.approx(1 / 12)
    assert r["time"] == pytest.approx(0.008)
    assert r["bandwidth_utilization"] == pytest.approx(1.0)
    assert r["compute_utilization"] == pytest.approx(1e9 / 0.008 / PEAK_FLOPS)


def test_big_matmul_is_compute_bound():
    n = 8192
    flops = 2 * n ** 3
    bytes_moved = 3 * n * n * 4
    r = solve(flops, bytes_moved, PEAK_FLOPS, PEAK_BW)
    assert r["bound"] == "compute"
    assert r["compute_utilization"] == pytest.approx(1.0)
    assert r["bandwidth_utilization"] < 1.0
    assert r["time"] == pytest.approx(flops / PEAK_FLOPS)


def test_exactly_at_the_ridge_counts_as_compute():
    ridge = ridge_point(PEAK_FLOPS, PEAK_BW)
    r = solve(ridge * 1000, 1000, PEAK_FLOPS, PEAK_BW)
    assert r["bound"] == "compute"
    assert r["compute_utilization"] == pytest.approx(1.0)
    assert r["bandwidth_utilization"] == pytest.approx(1.0)


def test_the_limiting_resource_is_fully_used_and_the_other_is_not():
    for flops, moved in [(1e6, 1e9), (1e12, 1e6), (5e9, 5e8), (3.0, 7.0)]:
        r = solve(flops, moved, 1e12, 1e11)
        used = (r["bandwidth_utilization"], r["compute_utilization"])
        assert max(used) == pytest.approx(1.0)
        assert min(used) <= 1.0 + 1e-12


def test_bound_matches_the_ridge_point():
    for flops, moved in [(1e6, 1e9), (1e12, 1e6), (13.0, 1.0), (12.9, 1.0), (13.1, 1.0)]:
        r = solve(flops, moved, 19.5e12, 1.5e12)
        below = flops / moved < ridge_point(19.5e12, 1.5e12)
        assert (r["bound"] == "memory") == below


def test_doubling_the_data_doubles_a_memory_bound_time():
    a = solve(1e6, 1e9, PEAK_FLOPS, PEAK_BW)
    b = solve(1e6, 2e9, PEAK_FLOPS, PEAK_BW)
    assert b["time"] == pytest.approx(2 * a["time"])


def test_a_faster_memory_helps_only_a_memory_bound_kernel():
    mem = solve(1e6, 1e9, 1e12, 1e11)
    mem_fast = solve(1e6, 1e9, 1e12, 2e11)
    assert mem_fast["time"] == pytest.approx(mem["time"] / 2)
    comp = solve(1e12, 1e6, 1e12, 1e11)
    comp_fast = solve(1e12, 1e6, 1e12, 2e11)
    assert comp_fast["time"] == pytest.approx(comp["time"])


def test_result_types():
    r = solve(1.0, 2.0, 3.0, 4.0)
    assert set(r) == {"intensity", "time", "bound", "bandwidth_utilization", "compute_utilization"}
    assert isinstance(r["bound"], str)
