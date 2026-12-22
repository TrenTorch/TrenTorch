import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def brute(n, edges):
    """A graph is a forest exactly when edges == nodes - components."""
    adj = [[] for _ in range(n)]
    for a, b in edges:
        adj[a].append(b)
        adj[b].append(a)
    seen = [False] * n
    components = 0
    for s in range(n):
        if not seen[s]:
            components += 1
            stack = [s]
            seen[s] = True
            while stack:
                u = stack.pop()
                for v in adj[u]:
                    if not seen[v]:
                        seen[v] = True
                        stack.append(v)
    return len(edges) > n - components


def test_chain_has_no_cycle():
    assert solve(4, [[0, 1], [1, 2], [2, 3]]) is False


def test_triangle_has_a_cycle():
    assert solve(3, [[0, 1], [1, 2], [2, 0]]) is True


def test_disconnected_pieces_without_a_cycle():
    assert solve(4, [[0, 1], [2, 3]]) is False


def test_no_edges():
    assert solve(1, []) is False
    assert solve(5, []) is False


def test_single_edge():
    assert solve(2, [[0, 1]]) is False


def test_repeated_edge_is_a_cycle():
    assert solve(2, [[0, 1], [1, 0]]) is True
    assert solve(2, [[0, 1], [0, 1]]) is True


def test_self_loop_is_a_cycle():
    assert solve(1, [[0, 0]]) is True
    assert solve(3, [[0, 1], [2, 2]]) is True


def test_cycle_in_a_second_component():
    assert solve(7, [[0, 1], [1, 2], [3, 4], [4, 5], [5, 3]]) is True


def test_star_and_tree_are_acyclic():
    assert solve(6, [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]) is False
    assert solve(7, [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]]) is False


def test_cycle_closed_by_the_last_edge():
    edges = [[i, i + 1] for i in range(9)] + [[9, 0]]
    assert solve(10, edges) is True


def test_edge_order_does_not_matter():
    edges = [[2, 0], [1, 2], [0, 1], [3, 4]]
    assert solve(5, edges) is True
    assert solve(5, list(reversed(edges))) is True


def test_random_graphs_against_the_forest_rule():
    rng = random.Random(23)
    for _ in range(500):
        n = rng.randint(1, 9)
        m = rng.randint(0, n + 2)
        edges = [[rng.randrange(n), rng.randrange(n)] for _ in range(m)]
        assert solve(n, edges) is brute(n, edges), (n, edges)


def test_long_path_then_a_cycle():
    n = 100000
    edges = [[i, i + 1] for i in range(n - 1)]
    assert solve(n, edges) is False
    edges.append([n - 1, 0])
    assert solve(n, edges) is True


def test_big_random_forest():
    rng = random.Random(5)
    n = 100000
    edges = [[i, rng.randrange(i)] for i in range(1, n)]  # a random tree
    assert solve(n, edges) is False
    edges.append([rng.randrange(n), rng.randrange(n)])
    assert solve(n, edges) is True
