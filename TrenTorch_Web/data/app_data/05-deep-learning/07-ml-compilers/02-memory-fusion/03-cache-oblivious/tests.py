import random

from _load import load_solution

_module = load_solution(__file__)
visit_order = _module.visit_order
solve = _module.solve


def reference(rows, cols, r0=0, c0=0):
    if rows == 1 and cols == 1:
        return [(r0, c0)]
    if rows >= cols:
        top = rows // 2
        return reference(top, cols, r0, c0) + reference(rows - top, cols, r0 + top, c0)
    left = cols // 2
    return reference(rows, left, r0, c0) + reference(rows, cols - left, r0, c0 + left)


def test_small_examples():
    assert visit_order(1, 1) == [(0, 0)]
    assert visit_order(2, 2) == [(0, 0), (0, 1), (1, 0), (1, 1)]
    assert visit_order(1, 3) == [(0, 0), (0, 1), (0, 2)]
    assert visit_order(3, 1) == [(0, 0), (1, 0), (2, 0)]


def test_four_by_four_starts_with_the_blocks():
    order = visit_order(4, 4)
    assert order[:8] == [(0, 0), (0, 1), (1, 0), (1, 1), (0, 2), (0, 3), (1, 2), (1, 3)]
    assert order[8:12] == [(2, 0), (2, 1), (3, 0), (3, 1)]


def test_against_the_recursive_definition():
    for rows in range(1, 14):
        for cols in range(1, 14):
            assert visit_order(rows, cols) == reference(rows, cols)


def test_every_cell_once():
    for rows, cols in [(1, 9), (9, 1), (7, 5), (16, 16), (33, 20)]:
        order = visit_order(rows, cols)
        assert sorted(order) == [(i, j) for i in range(rows) for j in range(cols)]


def test_aligned_blocks_are_contiguous_in_the_order():
    order = visit_order(8, 8)
    position = {cell: k for k, cell in enumerate(order)}
    for bi in range(0, 8, 2):
        for bj in range(0, 8, 2):
            ks = sorted(position[(bi + a, bj + b)] for a in range(2) for b in range(2))
            assert ks == list(range(ks[0], ks[0] + 4))
    for bi in range(0, 8, 4):
        for bj in range(0, 8, 4):
            ks = sorted(position[(bi + a, bj + b)] for a in range(4) for b in range(4))
            assert ks == list(range(ks[0], ks[0] + 16))


def test_transpose_examples():
    assert solve([[1, 2, 3], [4, 5, 6]]) == [[1, 4], [2, 5], [3, 6]]
    assert solve([[7]]) == [[7]]
    assert solve([]) == []
    assert solve([[1, 2, 3]]) == [[1], [2], [3]]


def test_transpose_of_random_matrices():
    rng = random.Random(2)
    for _ in range(100):
        rows, cols = rng.randint(1, 20), rng.randint(1, 20)
        m = [[rng.randint(0, 99) for _ in range(cols)] for _ in range(rows)]
        assert solve(m) == [list(col) for col in zip(*m)]


def test_input_is_not_modified():
    m = [[1, 2], [3, 4]]
    solve(m)
    assert m == [[1, 2], [3, 4]]


def test_a_big_matrix_does_not_recurse():
    order = visit_order(512, 512)
    assert len(order) == 512 * 512
    assert order[0] == (0, 0)
