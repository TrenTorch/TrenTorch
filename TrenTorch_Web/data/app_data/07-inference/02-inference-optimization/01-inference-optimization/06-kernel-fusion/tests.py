import pytest

from _load import load_solution

_module = load_solution(__file__)
unfused_bytes = _module.unfused_bytes
fused_bytes = _module.fused_bytes
solve = _module.solve


def test_statement_example():
    out = solve(1_000_000, 4, 4, 1e12)
    assert out["unfused_bytes"] == 32_000_000
    assert out["fused_bytes"] == 8_000_000
    assert out["saved_bytes"] == 24_000_000
    assert out["time_saved"] == pytest.approx(2.4e-5)
    assert out["speedup"] == pytest.approx(4.0)


def test_the_byte_counts():
    assert unfused_bytes(10, 3, 2) == 120
    assert fused_bytes(10, 2) == 40
    assert fused_bytes(1, 1) == 2


def test_one_operation_has_nothing_to_fuse():
    out = solve(1000, 1, 4, 1e9)
    assert out["saved_bytes"] == 0 and out["time_saved"] == 0.0 and out["speedup"] == pytest.approx(1.0)


def test_the_speedup_equals_the_number_of_operations():
    for ops in (1, 2, 5, 12):
        assert solve(777, ops, 2, 1e9)["speedup"] == pytest.approx(ops)


def test_fused_traffic_does_not_depend_on_the_chain_length():
    assert fused_bytes(500, 4) == solve(500, 3, 4, 1e9)["fused_bytes"] == solve(500, 30, 4, 1e9)["fused_bytes"]


def test_saved_bytes_are_the_difference_and_are_exact_integers():
    out = solve(3, 7, 2, 1e3)
    assert out["saved_bytes"] == out["unfused_bytes"] - out["fused_bytes"] == 7 * 12 - 12
    assert isinstance(out["saved_bytes"], int)


def test_time_saved_scales_with_the_bandwidth():
    slow = solve(10 ** 6, 4, 4, 1e11)["time_saved"]
    fast = solve(10 ** 6, 4, 4, 1e12)["time_saved"]
    assert slow == pytest.approx(10 * fast)


def test_a_smaller_itemsize_moves_fewer_bytes():
    assert solve(100, 3, 2, 1e9)["unfused_bytes"] * 2 == solve(100, 3, 4, 1e9)["unfused_bytes"]
