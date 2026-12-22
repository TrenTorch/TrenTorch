import numpy as np

from _load import load_solution

_module = load_solution(__file__)
local_decisions = _module.local_decisions
global_overflow = _module.global_overflow
solve = _module.solve

GOOD = np.array([1.0, 2.0])
BAD = np.array([1.0, np.inf])


def test_statement_examples():
    assert local_decisions([GOOD, BAD]) == [True, False]
    assert global_overflow([GOOD, BAD]) is True
    assert solve([GOOD, BAD]) == (False, None)
    ok, avg = solve([GOOD, GOOD * 3])
    assert ok is True and np.allclose(avg, [2.0, 4.0])


def test_nan_and_negative_infinity_count():
    assert global_overflow([GOOD, np.array([np.nan, 0.0])]) is True
    assert global_overflow([GOOD, np.array([-np.inf, 0.0])]) is True


def test_all_finite():
    assert global_overflow([GOOD, GOOD]) is False
    assert local_decisions([GOOD, GOOD]) == [True, True]


def test_workers_disagree_locally_but_agree_globally():
    grads = [GOOD, GOOD, BAD, GOOD]
    assert len(set(local_decisions(grads))) == 2
    assert solve(grads)[0] is False


def test_one_overflow_anywhere_stops_everyone():
    for position in range(4):
        grads = [GOOD.copy() for _ in range(4)]
        grads[position] = BAD
        assert solve(grads) == (False, None)


def test_the_average():
    grads = [np.array([1.0, 0.0]), np.array([3.0, 4.0]), np.array([5.0, 8.0])]
    ok, avg = solve(grads)
    assert ok and np.allclose(avg, [3.0, 4.0])


def test_a_single_worker():
    ok, avg = solve([GOOD])
    assert ok and np.array_equal(avg, GOOD)
    assert solve([BAD]) == (False, None)


def test_the_result_is_a_new_array_and_inputs_are_unchanged():
    a, b = np.array([1.0, 1.0]), np.array([3.0, 3.0])
    ok, avg = solve([a, b])
    avg += 100
    assert np.array_equal(a, [1.0, 1.0]) and np.array_equal(b, [3.0, 3.0])
    ok, avg = solve([a])
    avg += 100
    assert np.array_equal(a, [1.0, 1.0])


def test_float16_gradients_are_averaged_without_overflow_surprises():
    a = np.array([60000.0], dtype=np.float16)
    ok, avg = solve([a, a])
    assert ok and np.isfinite(avg).all() and float(avg[0]) == 60000.0


def test_many_workers_and_a_large_gradient():
    grads = [np.full(100_000, float(r)) for r in range(64)]
    ok, avg = solve(grads)
    assert ok and np.allclose(avg, 31.5)
