import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
liveness = _module.liveness

OPS = [("a", 10, []), ("b", 20, ["a"]), ("c", 5, ["b"])]


def test_statement_example():
    assert solve(OPS) == 30
    assert solve(OPS, keep=["a"]) == 35
    assert liveness(OPS) == {"a": (0, 1), "b": (1, 2), "c": (2, 2)}


def test_no_ops():
    assert solve([]) == 0
    assert liveness([]) == {}


def test_a_single_op():
    assert solve([("x", 7, [])]) == 7


def test_external_inputs_cost_nothing():
    assert solve([("y", 5, ["input"])]) == 5
    assert liveness([("y", 5, ["input"])]) == {"y": (0, 0)}


def test_an_unread_tensor_is_freed_right_away():
    ops = [("a", 100, []), ("b", 1, []), ("c", 1, [])]
    assert solve(ops) == 100
    assert liveness(ops) == {"a": (0, 0), "b": (1, 1), "c": (2, 2)}


def test_a_long_lived_tensor_raises_the_peak():
    ops = [("w", 50, []), ("t1", 10, []), ("t2", 10, ["t1"]), ("out", 10, ["t2", "w"])]
    assert solve(ops) == 70
    assert liveness(ops)["w"] == (0, 3)


def test_the_last_reader_is_what_counts():
    ops = [("a", 10, []), ("b", 10, ["a"]), ("c", 10, ["a"]), ("d", 1, ["c"])]
    assert liveness(ops)["a"] == (0, 2)
    assert solve(ops) == 20


def test_a_reordering_can_lower_the_peak():
    big = [("a", 10, []), ("b", 10, []), ("c", 10, []), ("x", 1, ["a", "b", "c"])]
    assert solve(big) == 31
    lean = [("a", 10, []), ("x1", 1, ["a"]), ("b", 10, []), ("x2", 1, ["b", "x1"]),
            ("c", 10, []), ("x3", 1, ["c", "x2"])]
    assert solve(lean) < solve(big)


def test_keep_keeps_everything_alive_to_the_end():
    ops = [("a", 5, []), ("b", 5, ["a"]), ("c", 5, ["b"]), ("d", 5, ["c"])]
    assert solve(ops) == 10
    assert solve(ops, keep=["a", "b", "c", "d"]) == 20


def test_the_peak_never_exceeds_the_sum_and_is_at_least_the_biggest_step():
    rng = random.Random(1)
    for _ in range(100):
        ops, names = [], []
        for i in range(rng.randint(1, 15)):
            ins = rng.sample(names, rng.randint(0, min(2, len(names)))) if names else []
            ops.append((f"t{i}", rng.randint(0, 20), ins))
            names.append(f"t{i}")
        total = sum(s for _, s, _ in ops)
        sizes = {n: s for n, s, _ in ops}
        peak = solve(ops)
        assert peak <= total
        assert peak >= max(s + sum(sizes[t] for t in ins) for _, s, ins in ops)
        assert solve(ops, keep=names) == total


def test_a_chain_of_ten_thousand_ops():
    ops = [(f"t{i}", 8, [f"t{i - 1}"] if i else []) for i in range(10000)]
    assert solve(ops) == 16
