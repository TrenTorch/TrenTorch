import pytest

from _load import load_solution

_module = load_solution(__file__)
assign = _module.assign
count_casts = _module.count_casts
memory = _module.memory
solve = _module.solve
FP32_OPS = _module.FP32_OPS

OPS = ["matmul", "relu", "softmax", "matmul", "sum"]


def test_assign_example():
    assert assign(OPS) == ["fp16", "fp16", "fp32", "fp16", "fp32"]


def test_default_fp32_set():
    assert FP32_OPS == {"softmax", "layernorm", "exp", "log", "sum", "loss"}
    for op in FP32_OPS:
        assert assign([op]) == ["fp32"]
    assert assign(["conv", "gelu", "add"]) == ["fp16"] * 3


def test_custom_fp32_set():
    assert assign(["a", "b", "c"], {"b"}) == ["fp16", "fp32", "fp16"]
    assert assign(["softmax"], set()) == ["fp16"]


def test_casts_example():
    assert count_casts(assign(OPS)) == 4


def test_casts_start_at_the_input():
    assert count_casts(["fp32", "fp32"]) == 0
    assert count_casts(["fp16", "fp16"]) == 1
    assert count_casts(["fp16", "fp16"], input_dtype="fp16") == 0
    assert count_casts(["fp32", "fp16"], input_dtype="fp16") == 2


def test_no_ops_no_casts():
    assert count_casts([]) == 0


def test_runs_of_the_same_type_cost_one_cast():
    assert count_casts(["fp16"] * 10 + ["fp32"] * 10) == 2


def test_alternating_types_cost_one_cast_each():
    assert count_casts(["fp16", "fp32"] * 5) == 10


def test_memory():
    assert memory([10, 10, 10, 10, 10], assign(OPS)) == 140
    assert memory([], []) == 0
    assert memory([1000], ["fp32"]) == 4000
    assert memory([1000], ["fp16"]) == 2000


def test_solve():
    out = solve(OPS)
    assert out["dtypes"] == ["fp16", "fp16", "fp32", "fp16", "fp32"]
    assert out["casts"] == 4
    assert out["fp16_fraction"] == pytest.approx(0.6)
    assert "bytes" not in out


def test_solve_with_sizes():
    out = solve(OPS, [10] * 5)
    assert out["bytes"] == 140


def test_solve_empty():
    out = solve([])
    assert out == {"dtypes": [], "casts": 0, "fp16_fraction": 0.0}


def test_all_fp16_model():
    out = solve(["conv", "relu", "conv"])
    assert out["casts"] == 1 and out["fp16_fraction"] == 1.0
