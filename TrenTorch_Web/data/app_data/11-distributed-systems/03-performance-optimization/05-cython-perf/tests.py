import numpy as np

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def fake_clock(values):
    it = iter(values)
    return lambda: next(it)


class Counter:
    def __init__(self, result):
        self.calls = 0
        self.result = result

    def __call__(self, *args):
        self.calls += 1
        return self.result


def test_statement_example():
    clock = fake_clock([0, 3, 10, 12, 20, 25, 30, 31, 40, 40.5, 50, 51])
    out = solve(Counter(5), Counter(5), repeats=3, timer=clock)
    assert out == {"slow": 2, "fast": 0.5, "speedup": 4.0, "same_result": True}


def test_each_function_runs_once_for_warmup_plus_repeats():
    slow, fast = Counter(1), Counter(1)
    solve(slow, fast, repeats=4, timer=fake_clock(range(100)))
    assert slow.calls == 5 and fast.calls == 5


def test_timer_is_called_twice_per_timed_run_only():
    calls = []

    def clock():
        calls.append(1)
        return float(len(calls))

    solve(Counter(1), Counter(1), repeats=3, timer=clock)
    assert len(calls) == 12


def test_warmup_is_not_timed():
    order = []

    def slow(*a):
        order.append("slow")

    def fast(*a):
        order.append("fast")

    def clock():
        order.append("clock")
        return float(len(order))

    solve(slow, fast, repeats=1, timer=clock)
    assert order == ["slow", "fast", "clock", "slow", "clock", "clock", "fast", "clock"]


def test_the_minimum_is_used_not_the_mean_or_the_last():
    clock = fake_clock([0, 9, 10, 11, 20, 28, 30, 31, 40, 45, 50, 52])
    out = solve(Counter(0), Counter(0), repeats=3, timer=clock)
    assert out["slow"] == 1
    assert out["fast"] == 1


def test_arguments_are_passed_through():
    seen = []

    def f(a, b):
        seen.append((a, b))
        return a + b

    out = solve(f, f, args=(2, 3), repeats=2, timer=fake_clock(range(100)))
    assert out["same_result"] is True
    assert set(seen) == {(2, 3)}


def test_different_results_are_reported():
    out = solve(Counter(1), Counter(2), repeats=1, timer=fake_clock(range(100)))
    assert out["same_result"] is False


def test_numpy_results_are_compared_as_a_whole():
    a = np.arange(5)
    out = solve(Counter(a), Counter(a.copy()), repeats=1, timer=fake_clock(range(100)))
    assert out["same_result"] is True
    out = solve(Counter(a), Counter(a + 1), repeats=1, timer=fake_clock(range(100)))
    assert out["same_result"] is False
    out = solve(Counter(a), Counter(np.arange(6)), repeats=1, timer=fake_clock(range(100)))
    assert out["same_result"] is False


def test_zero_fast_time_gives_infinity():
    out = solve(Counter(1), Counter(1), repeats=1, timer=fake_clock([0, 2, 5, 5]))
    assert out["speedup"] == float("inf")


def test_the_real_clock_works():
    def slow(n):
        total = 0
        for i in range(n):
            total += i
        return total

    def fast(n):
        return n * (n - 1) // 2

    out = solve(slow, fast, args=(20000,), repeats=3)
    assert out["same_result"] is True
    assert out["slow"] > 0 and out["fast"] >= 0
    assert out["speedup"] > 1
