import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
exposed_comm = _module.exposed_comm


def brute(compute, comm):
    t_compute, channel_free = 0, 0
    for c, k in zip(compute, comm):
        t_compute += c
        start = max(t_compute, channel_free)
        channel_free = start + k
    return channel_free


def test_statement_example():
    assert solve([4, 4, 4], [3, 3, 3], overlap=False) == 21
    assert solve([4, 4, 4], [3, 3, 3], overlap=True) == 15
    assert exposed_comm([4, 4, 4], [3, 3, 3]) == 3


def test_no_layers():
    assert solve([], [], True) == 0.0
    assert solve([], [], False) == 0.0
    assert exposed_comm([], []) == 0.0


def test_one_layer_cannot_overlap_with_anything():
    assert solve([5], [2], True) == 7
    assert solve([5], [2], False) == 7


def test_communication_slower_than_compute_queues_up():
    # channel is the bottleneck: ready at 1, 2, 3, but each all-reduce takes 10
    assert solve([1, 1, 1], [10, 10, 10], True) == 31
    assert exposed_comm([1, 1, 1], [10, 10, 10]) == 28


def test_fast_communication_is_almost_fully_hidden():
    assert solve([10, 10, 10, 10], [1, 1, 1, 1], True) == 41
    assert exposed_comm([10, 10, 10, 10], [1, 1, 1, 1]) == 1


def test_overlap_is_never_slower():
    rng = random.Random(1)
    for _ in range(200):
        n = rng.randint(1, 12)
        compute = [rng.randint(0, 9) for _ in range(n)]
        comm = [rng.randint(0, 9) for _ in range(n)]
        assert solve(compute, comm, True) <= solve(compute, comm, False)


def test_never_faster_than_either_resource_alone():
    rng = random.Random(2)
    for _ in range(200):
        n = rng.randint(1, 12)
        compute = [rng.randint(0, 9) for _ in range(n)]
        comm = [rng.randint(0, 9) for _ in range(n)]
        total = solve(compute, comm, True)
        assert total >= sum(compute) and total >= sum(comm)
        assert total >= sum(compute) + comm[-1]


def test_against_a_simple_simulation():
    rng = random.Random(3)
    for _ in range(300):
        n = rng.randint(1, 15)
        compute = [rng.randint(0, 9) for _ in range(n)]
        comm = [rng.randint(0, 9) for _ in range(n)]
        assert solve(compute, comm, True) == brute(compute, comm)


def test_zero_communication():
    assert solve([1, 2, 3], [0, 0, 0], True) == 6
    assert exposed_comm([1, 2, 3], [0, 0, 0]) == 0


def test_float_times_and_return_type():
    out = solve([0.5, 0.25], [0.125, 0.5], True)
    assert out == pytest.approx(1.25)
    assert isinstance(out, float)


def test_a_big_model():
    compute = [1.0] * 100000
    comm = [0.5] * 100000
    assert solve(compute, comm, True) == pytest.approx(100000.5)
