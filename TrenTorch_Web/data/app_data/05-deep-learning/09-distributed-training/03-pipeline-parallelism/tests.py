import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
max_in_flight = _module.max_in_flight


def fmt(ops):
    return " ".join(f"{k}{i}" for k, i in ops)


def test_statement_example():
    s = solve(3, 4)
    assert fmt(s[0]) == "F0 F1 F2 B0 F3 B1 B2 B3"
    assert fmt(s[1]) == "F0 F1 B0 F2 B1 F3 B2 B3"
    assert fmt(s[2]) == "F0 B0 F1 B1 F2 B2 F3 B3"
    assert [max_in_flight(ops) for ops in s] == [3, 2, 1]


def test_one_stage():
    assert fmt(solve(1, 3)[0]) == "F0 B0 F1 B1 F2 B2"


def test_fewer_microbatches_than_stages():
    s = solve(4, 2)
    assert fmt(s[0]) == "F0 F1 B0 B1"
    assert fmt(s[3]) == "F0 B0 F1 B1"


def test_every_stage_runs_every_op_once_and_forward_before_backward():
    for stages in (1, 2, 4, 8):
        for m in (1, 3, 8, 20):
            for ops in solve(stages, m):
                assert sorted(ops) == sorted([("F", i) for i in range(m)] + [("B", i) for i in range(m)])
                pos = {op: k for k, op in enumerate(ops)}
                for i in range(m):
                    assert pos[("F", i)] < pos[("B", i)]
                forwards = [i for k, i in ops if k == "F"]
                backwards = [i for k, i in ops if k == "B"]
                assert forwards == list(range(m)) and backwards == list(range(m))


def test_memory_is_bounded_by_the_stage_depth():
    for stages in (2, 4, 8):
        for m in (1, 4, 16, 64):
            for s, ops in enumerate(solve(stages, m)):
                assert max_in_flight(ops) == min(stages - s, m)


def test_gpipe_would_hold_everything():
    gpipe = [("F", i) for i in range(8)] + [("B", i) for i in range(8)]
    assert max_in_flight(gpipe) == 8
    assert max_in_flight(solve(4, 8)[0]) == 4


def test_max_in_flight_basics():
    assert max_in_flight([]) == 0
    assert max_in_flight([("F", 0), ("B", 0)]) == 1
    assert max_in_flight([("F", 0), ("F", 1), ("B", 0), ("F", 2), ("B", 1), ("B", 2)]) == 2


def test_the_schedule_can_be_executed_without_deadlock():
    # Run all stages together: an op may run once the ops it depends on finished in an earlier round.
    for stages, m in [(3, 4), (4, 8), (5, 3), (8, 16), (1, 5)]:
        schedule = solve(stages, m)
        done = set()
        position = [0] * stages
        total = sum(len(ops) for ops in schedule)
        finished = 0
        while finished < total:
            newly = []
            for s in range(stages):
                if position[s] == len(schedule[s]):
                    continue
                kind, i = schedule[s][position[s]]
                if kind == "F":
                    ready = s == 0 or (s - 1, "F", i) in done
                else:
                    ready = (s, "F", i) in done and (s == stages - 1 or (s + 1, "B", i) in done)
                if ready:
                    newly.append((s, kind, i))
            assert newly, "deadlock"
            for s, kind, i in newly:
                done.add((s, kind, i))
                position[s] += 1
                finished += 1
