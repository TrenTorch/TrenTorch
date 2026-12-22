import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
tile_count = _module.tile_count
row_changes = _module.row_changes


def test_statement_example_ij():
    assert solve(3, 4, 2, 2) == [
        (0, 0), (0, 1), (1, 0), (1, 1),
        (0, 2), (0, 3), (1, 2), (1, 3),
        (2, 0), (2, 1),
        (2, 2), (2, 3),
    ]


def test_statement_example_ji():
    assert solve(3, 4, 2, 2, "ji") == [
        (0, 0), (1, 0), (0, 1), (1, 1),
        (2, 0), (2, 1),
        (0, 2), (1, 2), (0, 3), (1, 3),
        (2, 2), (2, 3),
    ]


def test_one_big_tile_is_the_plain_nest():
    assert solve(2, 3, 10, 10) == [(i, j) for i in range(2) for j in range(3)]
    assert solve(2, 3, 10, 10, "ji") == [(i, j) for j in range(3) for i in range(2)]


def test_tile_of_one_visits_tile_by_tile():
    assert solve(2, 2, 1, 1) == [(0, 0), (0, 1), (1, 0), (1, 1)]
    assert solve(2, 2, 1, 1, "ji") == [(0, 0), (1, 0), (0, 1), (1, 1)]


def test_tiles_that_do_not_divide_the_array():
    visits = solve(5, 7, 2, 3)
    assert len(visits) == 35
    assert visits[:6] == [(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (1, 2)]
    assert visits[-1] == (4, 6)


def test_every_cell_exactly_once():
    rng = random.Random(3)
    for _ in range(100):
        n, m = rng.randint(1, 30), rng.randint(1, 30)
        ti, tj = rng.randint(1, 12), rng.randint(1, 12)
        for order in ("ij", "ji"):
            visits = solve(n, m, ti, tj, order)
            assert len(visits) == n * m
            assert set(visits) == {(i, j) for i in range(n) for j in range(m)}


def test_a_tile_is_finished_before_the_next_one_starts():
    n, m, ti, tj = 9, 10, 4, 3
    for order in ("ij", "ji"):
        tiles = [(i // ti, j // tj) for i, j in solve(n, m, ti, tj, order)]
        seen = []
        for t in tiles:
            if not seen or seen[-1] != t:
                assert t not in seen
                seen.append(t)
        assert len(seen) == tile_count(n, m, ti, tj)


def test_tile_order_follows_the_loop_order():
    ij = [(i // 2, j // 2) for i, j in solve(4, 6, 2, 2, "ij")][::4]
    assert ij == [(a, b) for a in range(2) for b in range(3)]
    ji = [(i // 2, j // 2) for i, j in solve(4, 6, 2, 2, "ji")][::4]
    assert ji == [(a, b) for b in range(3) for a in range(2)]


def test_tile_count():
    assert tile_count(3, 4, 2, 2) == 4
    assert tile_count(4, 4, 2, 2) == 4
    assert tile_count(5, 7, 2, 3) == 9
    assert tile_count(1, 1, 8, 8) == 1
    assert tile_count(100, 100, 1, 1) == 10000


def test_row_changes():
    assert row_changes([]) == 0
    assert row_changes([(0, 0)]) == 0
    assert row_changes([(0, 0), (0, 1), (1, 1), (1, 0), (2, 0)]) == 2


def test_interchange_changes_the_row_jumps():
    plain_ij = row_changes(solve(8, 8, 8, 8, "ij"))
    plain_ji = row_changes(solve(8, 8, 8, 8, "ji"))
    assert plain_ij == 7
    assert plain_ji == 63


def test_tiling_limits_the_row_range_inside_a_stretch():
    visits = solve(64, 64, 4, 4, "ji")
    for start in range(0, len(visits), 16):
        rows = {i for i, _ in visits[start:start + 16]}
        assert max(rows) - min(rows) < 4
