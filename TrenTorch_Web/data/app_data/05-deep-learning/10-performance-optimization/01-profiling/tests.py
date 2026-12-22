import random

from _load import load_solution

_module = load_solution(__file__)
self_times = _module.self_times
by_name = _module.by_name
solve = _module.solve

EVENTS = [("forward", 0, 10), ("matmul", 1, 6), ("relu", 6, 8), ("matmul", 12, 14)]


def test_statement_example():
    assert self_times(EVENTS) == [3, 5, 2, 2]
    assert by_name(EVENTS) == {"forward": 3, "matmul": 7, "relu": 2}
    assert solve(EVENTS, 2) == [("matmul", 7), ("forward", 3)]


def test_no_events():
    assert self_times([]) == []
    assert by_name([]) == {}
    assert solve([], 3) == []


def test_a_single_event_is_all_self_time():
    assert self_times([("a", 2, 7)]) == [5]


def test_input_order_does_not_matter_for_the_result():
    shuffled = [EVENTS[2], EVENTS[0], EVENTS[3], EVENTS[1]]
    assert self_times(shuffled) == [2, 3, 2, 5]
    assert by_name(shuffled) == by_name(EVENTS)


def test_only_direct_children_are_subtracted():
    events = [("a", 0, 10), ("b", 1, 9), ("c", 2, 5)]
    assert self_times(events) == [2, 5, 3]
    assert sum(self_times(events)) == 10


def test_siblings_touching_at_the_edges():
    events = [("p", 0, 6), ("x", 0, 3), ("y", 3, 6)]
    assert self_times(events) == [0, 3, 3]


def test_disjoint_events_are_independent():
    events = [("a", 0, 1), ("b", 5, 6), ("c", 2, 4)]
    assert self_times(events) == [1, 1, 2]


def test_zero_length_events():
    events = [("a", 0, 4), ("tick", 2, 2)]
    assert self_times(events) == [4, 0]


def test_identical_spans_nest_in_list_order():
    events = [("outer", 0, 5), ("inner", 0, 5)]
    assert self_times(events) == [0, 5]


def test_top_k_ties_and_limits():
    events = [("b", 0, 2), ("a", 3, 5), ("c", 6, 7)]
    assert solve(events, 2) == [("a", 2), ("b", 2)]
    assert solve(events, 10) == [("a", 2), ("b", 2), ("c", 1)]
    assert solve(events, 0) == []


def test_the_total_self_time_equals_the_covered_time_of_the_roots():
    rng = random.Random(1)
    for _ in range(100):
        events, roots = [], []
        t = 0
        for r in range(rng.randint(1, 5)):
            start, end = t, t + rng.randint(5, 40)
            roots.append(end - start)
            events.append((f"r{r}", start, end))
            cuts = sorted(rng.sample(range(start, end + 1), 2))
            events.append((f"c{r}", cuts[0], cuts[1]))
            t = end + rng.randint(0, 3)
        assert sum(self_times(events)) == sum(roots)


def test_input_is_not_modified():
    events = list(EVENTS)
    self_times(events)
    assert events == EVENTS


def test_many_events():
    events = [(f"e{i % 7}", i * 2, i * 2 + 1) for i in range(10000)]
    assert sum(self_times(events)) == 10000
