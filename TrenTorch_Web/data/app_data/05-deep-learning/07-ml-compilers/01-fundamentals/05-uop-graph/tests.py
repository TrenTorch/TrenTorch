import random

from _load import load_solution

_module = load_solution(__file__)
UOpGraph = _module.UOpGraph


def diamond():
    g = UOpGraph()
    a = g.add("const", arg=1)
    b = g.add("const", arg=2)
    s = g.add("add", (a, b))
    m = g.add("mul", (s, s))
    return g, a, b, s, m


def test_ids_start_at_zero_in_creation_order():
    g = UOpGraph()
    assert [g.add("const", arg=i) for i in range(4)] == [0, 1, 2, 3]
    assert len(g) == 4


def test_equal_nodes_are_shared():
    g = UOpGraph()
    a = g.add("const", arg=1)
    assert g.add("const", arg=1) == a
    assert len(g) == 1


def test_nodes_that_differ_are_different():
    g = UOpGraph()
    a = g.add("const", arg=1)
    b = g.add("const", arg=2)
    assert g.add("add", (a, b)) != g.add("add", (b, a))
    assert g.add("add", (a, b)) != g.add("mul", (a, b))
    assert g.add("const", arg=1) != g.add("const", arg="1")
    assert g.add("const") != g.add("const", arg=0)


def test_srcs_can_be_a_list_or_tuple():
    g = UOpGraph()
    a, b = g.add("c", arg=1), g.add("c", arg=2)
    assert g.add("add", [a, b]) == g.add("add", (a, b))
    assert g.node(g.add("add", [a, b])) == ("add", (a, b), None)


def test_node_returns_the_parts():
    g, a, b, s, m = diamond()
    assert g.node(a) == ("const", (), 1)
    assert g.node(m) == ("mul", (s, s), None)


def test_statement_example():
    g, a, b, s, m = diamond()
    assert g.add("const", arg=1) == 0
    assert len(g) == 4
    assert g.toposort(m) == [0, 1, 2, 3]
    assert g.toposort(s) == [0, 1, 2]


def test_unreachable_nodes_are_left_out():
    g, a, b, s, m = diamond()
    extra = g.add("const", arg=99)
    assert extra not in g.toposort(m)
    assert g.toposort(extra) == [extra]


def test_exact_order_is_depth_first_left_to_right():
    g = UOpGraph()
    x = g.add("in", arg="x")
    y = g.add("in", arg="y")
    z = g.add("in", arg="z")
    p = g.add("mul", (z, x))     # z first, then x
    q = g.add("add", (p, y))
    r = g.add("sub", (q, x))
    assert g.toposort(r) == [z, x, p, y, q, r]


def test_a_shared_node_appears_once():
    g, a, b, s, m = diamond()
    top = g.add("add", (m, s))
    order = g.toposort(top)
    assert sorted(order) == sorted(set(order))
    assert order == [0, 1, 2, 3, 4]


def test_single_node():
    g = UOpGraph()
    a = g.add("const", arg=5)
    assert g.toposort(a) == [a]


def test_random_dags_give_valid_orders():
    rng = random.Random(10)
    for _ in range(100):
        g = UOpGraph()
        ids = [g.add("in", arg=i) for i in range(rng.randint(1, 4))]
        for _ in range(rng.randint(1, 30)):
            srcs = tuple(rng.choice(ids) for _ in range(rng.randint(0, 3)))
            ids.append(g.add(rng.choice(["add", "mul", "neg"]), srcs))
        root = ids[-1]
        order = g.toposort(root)
        position = {n: i for i, n in enumerate(order)}
        assert len(position) == len(order)
        assert order[-1] == root
        for n in order:
            for src in g.node(n)[1]:
                assert position[src] < position[n]
        # every reachable node is listed
        seen, stack = set(), [root]
        while stack:
            n = stack.pop()
            if n not in seen:
                seen.add(n)
                stack.extend(g.node(n)[1])
        assert set(order) == seen


def test_deep_chain_does_not_recurse():
    g = UOpGraph()
    prev = g.add("in", arg=0)
    for i in range(100000):
        prev = g.add("neg", (prev,))
    order = g.toposort(prev)
    assert len(order) == 100001
    assert order[0] == 0 and order[-1] == prev


def test_hash_consing_scales():
    g = UOpGraph()
    for _ in range(50000):
        a = g.add("const", arg=1)
        g.add("neg", (a,))
    assert len(g) == 2
