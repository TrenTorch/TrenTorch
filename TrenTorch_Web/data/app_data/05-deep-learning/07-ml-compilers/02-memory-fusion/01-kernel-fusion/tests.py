import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
fuse = _module.fuse
solve = _module.solve
traffic_bytes = _module.traffic_bytes


def apply_one_by_one(ops, x):
    for name in ops:
        x = {"neg": -x, "relu": max(x, 0), "square": x * x, "inc": x + 1, "half": x / 2}[name]
    return x


def test_statement_examples():
    f = fuse(["neg", "inc", "relu"])
    assert f(3) == 0
    assert f(-4) == 5
    assert solve(["square", "half"], [2, 4]) == [2.0, 8.0]
    assert traffic_bytes(1000, 3, 4, False) == 24000
    assert traffic_bytes(1000, 3, 4, True) == 8000


def test_every_op_alone():
    assert fuse(["neg"])(5) == -5
    assert fuse(["relu"])(-2) == 0 and fuse(["relu"])(2) == 2
    assert fuse(["square"])(-3) == 9
    assert fuse(["inc"])(1) == 2
    assert fuse(["half"])(5) == 2.5


def test_order_matters():
    assert fuse(["inc", "square"])(2) == 9
    assert fuse(["square", "inc"])(2) == 5


def test_empty_chain_is_the_identity():
    assert fuse([])(7) == 7
    assert solve([], [1, 2, 3]) == [1, 2, 3]


def test_unknown_op():
    with pytest.raises(ValueError):
        fuse(["relu", "softmax"])
    with pytest.raises(ValueError):
        solve(["nope"], [])


def test_fuse_checks_names_before_it_is_called():
    with pytest.raises(ValueError):
        fuse(["tanh"])


def test_random_chains_match_step_by_step():
    rng = random.Random(1)
    names = ["neg", "relu", "square", "inc", "half"]
    for _ in range(200):
        ops = [rng.choice(names) for _ in range(rng.randint(0, 8))]
        values = [rng.randint(-5, 5) for _ in range(rng.randint(0, 20))]
        assert solve(ops, values) == [apply_one_by_one(ops, v) for v in values]


def test_input_is_not_modified_and_result_is_new():
    values = [1, -2, 3]
    out = solve(["neg"], values)
    assert values == [1, -2, 3]
    assert out is not values


def test_one_pass_every_element_goes_through_all_ops_in_turn():
    # Every call of the fused function takes one number through the whole chain.
    f = fuse(["inc", "inc", "inc"])
    assert [f(x) for x in range(3)] == [3, 4, 5]


def test_traffic_savings():
    for k in (1, 2, 5, 10):
        un = traffic_bytes(10 ** 6, k, 4, False)
        fu = traffic_bytes(10 ** 6, k, 4, True)
        assert un == k * fu
        assert fu == 8_000_000


def test_traffic_with_no_ops():
    assert traffic_bytes(100, 0, 4, False) == 0
    assert traffic_bytes(100, 0, 4, True) == 0


def test_a_large_input():
    values = list(range(100000))
    out = solve(["square", "half", "inc"], values)
    assert out[10] == 51.0 and len(out) == 100000
