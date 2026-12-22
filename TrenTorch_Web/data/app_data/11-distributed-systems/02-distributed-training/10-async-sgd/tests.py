import numpy as np
import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve

grad = lambda w: 2 * w


def test_statement_example():
    events = [("read", "A"), ("read", "B"), ("push", "A"), ("push", "B")]
    w, staleness = solve(1.0, 0.1, grad, events)
    assert w == pytest.approx(0.6)
    assert staleness == [0, 1]


def test_one_worker_is_sequential_sgd():
    events = [("read", "A"), ("push", "A")] * 5
    w, staleness = solve(1.0, 0.1, grad, events)
    assert w == pytest.approx(0.8 ** 5)
    assert staleness == [0] * 5


def test_workers_taking_turns_have_no_staleness():
    events = []
    for _ in range(3):
        for name in "ABC":
            events += [("read", name), ("push", name)]
    w, staleness = solve(1.0, 0.1, grad, events)
    assert w == pytest.approx(0.8 ** 9)
    assert staleness == [0] * 9


def test_staleness_grows_with_the_overlap():
    events = [("read", "A"), ("read", "B"), ("read", "C"),
              ("push", "B"), ("push", "C"), ("push", "A")]
    _, staleness = solve(1.0, 0.1, grad, events)
    assert staleness == [0, 1, 2]


def test_a_push_uses_the_old_weights_for_the_gradient_but_the_new_ones_for_the_update():
    events = [("read", "A"), ("read", "B"), ("push", "A"), ("push", "B")]
    seen = []

    def spy(w):
        seen.append(w)
        return 2 * w

    solve(1.0, 0.1, spy, events)
    assert seen == [1.0, 1.0]


def test_a_second_read_replaces_the_first():
    events = [("read", "A"), ("push", "A"), ("read", "A"), ("read", "A"), ("push", "A")]
    w, staleness = solve(1.0, 0.1, grad, events)
    assert w == pytest.approx(0.64)
    assert staleness == [0, 0]


def test_a_read_is_used_up_by_a_push():
    with pytest.raises(ValueError):
        solve(1.0, 0.1, grad, [("read", "A"), ("push", "A"), ("push", "A")])


def test_push_without_read():
    with pytest.raises(ValueError):
        solve(1.0, 0.1, grad, [("push", "A")])
    with pytest.raises(ValueError):
        solve(1.0, 0.1, grad, [("read", "A"), ("push", "B")])


def test_unknown_action():
    with pytest.raises(ValueError):
        solve(1.0, 0.1, grad, [("pull", "A")])


def test_no_events():
    assert solve(3.0, 0.1, grad, []) == (3.0, [])


def test_arrays_are_not_changed_in_place():
    w0 = np.array([1.0, -2.0])
    events = [("read", "A"), ("read", "B"), ("push", "A"), ("push", "B")]
    w, staleness = solve(w0, 0.1, grad, events)
    assert np.array_equal(w0, [1.0, -2.0])
    assert np.allclose(w, [0.6, -1.2])
    assert staleness == [0, 1]


def test_stale_gradients_can_diverge_when_the_step_is_big():
    # lr 0.9: synchronous steps shrink w by 0.8 each, but 4 workers all reading the same
    # weights and pushing together apply 4 steps of the same gradient.
    events = [("read", n) for n in "ABCD"] + [("push", n) for n in "ABCD"]
    w, staleness = solve(1.0, 0.45, grad, events)
    assert staleness == [0, 1, 2, 3]
    assert abs(w) > 1.0          # 1 - 4 * 0.9 = -2.6
    assert w == pytest.approx(1.0 - 4 * 0.45 * 2.0)


def test_many_events_are_fast():
    events = []
    for i in range(50000):
        events += [("read", i % 7), ("push", i % 7)]
    w, staleness = solve(1.0, 1e-6, grad, events)
    assert len(staleness) == 50000
    assert w < 1.0
