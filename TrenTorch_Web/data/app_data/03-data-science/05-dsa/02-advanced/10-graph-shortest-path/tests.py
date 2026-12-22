import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def bellman_ford(n, edges, source):
    inf = float("inf")
    dist = [inf] * n
    dist[source] = 0
    for _ in range(n):
        changed = False
        for u, v, w in edges:
            if dist[u] != inf and dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                changed = True
        if not changed:
            break
    return [d if d != inf else -1 for d in dist]


def test_statement_example():
    assert solve(4, [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1]], 0) == [0, 3, 1, 4]


def test_unreachable_city():
    assert solve(3, [[0, 1, 5]], 0) == [0, 5, -1]


def test_single_city():
    assert solve(1, [], 0) == [0]


def test_roads_are_one_way():
    assert solve(2, [[0, 1, 3]], 1) == [-1, 0]
    assert solve(2, [[0, 1, 3]], 0) == [0, 3]


def test_source_in_the_middle():
    edges = [[0, 1, 1], [1, 2, 1], [2, 3, 1]]
    assert solve(4, edges, 2) == [-1, -1, 0, 1]


def test_parallel_roads_use_the_shorter_one():
    assert solve(2, [[0, 1, 9], [0, 1, 2], [0, 1, 5]], 0) == [0, 2]


def test_self_loops_are_ignored():
    assert solve(2, [[0, 0, 1], [0, 1, 4], [1, 1, 0]], 0) == [0, 4]


def test_zero_length_roads():
    assert solve(3, [[0, 1, 0], [1, 2, 0]], 0) == [0, 0, 0]


def test_the_long_way_can_be_shorter():
    edges = [[0, 3, 100], [0, 1, 1], [1, 2, 1], [2, 3, 1]]
    assert solve(4, edges, 0) == [0, 1, 2, 3]


def test_cycle_in_the_graph():
    edges = [[0, 1, 2], [1, 2, 2], [2, 0, 2], [2, 3, 1]]
    assert solve(4, edges, 0) == [0, 2, 4, 5]


def test_random_graphs_against_bellman_ford():
    rng = random.Random(43)
    for _ in range(300):
        n = rng.randint(1, 10)
        edges = [[rng.randrange(n), rng.randrange(n), rng.randint(0, 9)]
                 for _ in range(rng.randint(0, 3 * n))]
        source = rng.randrange(n)
        assert solve(n, edges, source) == bellman_ford(n, edges, source), (n, edges, source)


def test_long_chain():
    n = 20000
    edges = [[i, i + 1, 3] for i in range(n - 1)]
    result = solve(n, edges, 0)
    assert result[-1] == 3 * (n - 1)
    assert result[100] == 300


def test_large_random_graph():
    rng = random.Random(8)
    n = 20000
    edges = [[i, i + 1, rng.randint(1, 10000)] for i in range(n - 1)]
    edges += [[rng.randrange(n), rng.randrange(n), rng.randint(0, 10000)] for _ in range(80000)]
    result = solve(n, edges, 0)
    assert result[0] == 0
    assert all(d >= 0 for d in result)  # the chain makes every city reachable
    # no road can be improved by going through it
    for u, v, w in edges[:2000]:
        assert result[v] <= result[u] + w
