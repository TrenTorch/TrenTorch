import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def assert_valid_order(n, edges, order):
    assert isinstance(order, list)
    assert sorted(order) == list(range(n)), "every task must appear exactly once"
    position = {task: i for i, task in enumerate(order)}
    for a, b in edges:
        assert position[a] < position[b], f"task {a} must come before {b}"


def has_cycle(n, edges):
    """Slow independent check: repeatedly delete nodes with no incoming edge."""
    alive = set(range(n))
    remaining = [tuple(e) for e in edges]
    while True:
        targets = {b for a, b in remaining}
        free = [v for v in alive if v not in targets]
        if not free:
            return bool(alive)
        for v in free:
            alive.discard(v)
        remaining = [(a, b) for a, b in remaining if a in alive and b in alive]


def test_diamond():
    edges = [[0, 1], [0, 2], [1, 3], [2, 3]]
    assert_valid_order(4, edges, solve(4, edges))


def test_no_edges_returns_every_task():
    assert_valid_order(3, [], solve(3, []))
    assert_valid_order(1, [], solve(1, []))


def test_simple_chain_has_one_order():
    assert solve(4, [[0, 1], [1, 2], [2, 3]]) == [0, 1, 2, 3]
    assert solve(4, [[3, 2], [2, 1], [1, 0]]) == [3, 2, 1, 0]


def test_cycle_returns_empty_list():
    assert solve(2, [[0, 1], [1, 0]]) == []
    assert solve(3, [[0, 1], [1, 2], [2, 0]]) == []


def test_self_dependency_is_a_cycle():
    assert solve(2, [[1, 1]]) == []


def test_cycle_hidden_behind_valid_tasks():
    assert solve(5, [[0, 1], [1, 2], [2, 3], [3, 1], [3, 4]]) == []


def test_disconnected_components():
    edges = [[0, 1], [2, 3]]
    assert_valid_order(5, edges, solve(5, edges))


def test_duplicate_edges():
    edges = [[0, 1], [0, 1], [1, 2]]
    assert_valid_order(3, edges, solve(3, edges))


def test_task_order_does_not_depend_on_edge_order():
    edges = [[4, 5], [0, 4], [3, 0], [2, 3], [1, 2]]
    assert_valid_order(6, edges, solve(6, edges))
    assert_valid_order(6, list(reversed(edges)), solve(6, list(reversed(edges))))


def test_random_graphs():
    rng = random.Random(33)
    for _ in range(400):
        n = rng.randint(1, 9)
        edges = [[rng.randrange(n), rng.randrange(n)] for _ in range(rng.randint(0, 2 * n))]
        result = solve(n, edges)
        if has_cycle(n, edges):
            assert result == [], (n, edges)
        else:
            assert_valid_order(n, edges, result)


def test_random_dags_are_always_sortable():
    rng = random.Random(2)
    for _ in range(100):
        n = rng.randint(2, 30)
        perm = list(range(n))
        rng.shuffle(perm)
        edges = []
        for _ in range(rng.randint(0, 3 * n)):
            i, j = sorted(rng.sample(range(n), 2))
            edges.append([perm[i], perm[j]])  # always goes forward in perm
        assert_valid_order(n, edges, solve(n, edges))


def test_large_dag():
    n = 100000
    rng = random.Random(9)
    edges = [[i, i + 1] for i in range(n - 1)]
    edges += [[rng.randrange(n - 1), n - 1] for _ in range(100000)]
    result = solve(n, edges)
    assert result == list(range(n))


def test_large_graph_with_a_cycle():
    n = 100000
    edges = [[i, i + 1] for i in range(n - 1)] + [[n - 1, n // 2]]
    assert solve(n, edges) == []
