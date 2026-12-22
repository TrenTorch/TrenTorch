import random

from _load import load_solution

_module = load_solution(__file__)
can_vectorize = _module.can_vectorize
max_vector_width = _module.max_vector_width


def run_scalar(data, w, reads, n):
    a = list(data)
    for i in range(n):
        a[i + w] = sum(a[i + r] for r in reads) + 1
    return a


def run_vector(data, w, reads, n, vl):
    a = list(data)
    for start in range(0, n, vl):
        chunk = range(start, min(start + vl, n))
        values = [sum(a[i + r] for r in reads) + 1 for i in chunk]   # load and compute everything first
        for i, v in zip(chunk, values):                               # then store
            a[i + w] = v
    return a


def test_statement_examples():
    assert can_vectorize(4, [0], 4) is True
    assert can_vectorize(4, [0], 8) is False
    assert max_vector_width(4, [0]) == 4
    assert max_vector_width(0, [-1]) == 1
    assert max_vector_width(0, [1]) is None


def test_same_iteration_and_later_reads_are_fine():
    assert can_vectorize(0, [0], 64) is True
    assert can_vectorize(0, [1, 2, 3], 64) is True
    assert max_vector_width(2, [2, 3, 9]) is None


def test_the_nearest_dependence_decides():
    assert max_vector_width(8, [0, 6, 4]) == 2
    assert can_vectorize(8, [0, 6, 4], 2) is True
    assert can_vectorize(8, [0, 6, 4], 3) is False


def test_width_one_is_always_fine():
    for w in range(-3, 4):
        for r in range(-3, 4):
            assert can_vectorize(w, [r], 1) is True


def test_boundary_of_the_width():
    for d in (1, 2, 5, 16):
        assert can_vectorize(d, [0], d) is True
        assert can_vectorize(d, [0], d + 1) is False
        assert max_vector_width(d, [0]) == d


def test_negative_offsets():
    assert max_vector_width(-1, [-3]) == 2
    assert max_vector_width(-5, [-2, -1]) is None


def test_consistency_between_the_two_functions():
    rng = random.Random(1)
    for _ in range(300):
        w = rng.randint(-6, 6)
        reads = [rng.randint(-6, 6) for _ in range(rng.randint(1, 4))]
        limit = max_vector_width(w, reads)
        for vl in range(1, 20):
            assert can_vectorize(w, reads, vl) == (limit is None or vl <= limit)


def test_against_running_both_versions():
    rng = random.Random(2)
    for _ in range(400):
        w = rng.randint(0, 5)
        reads = [rng.randint(0, 6) for _ in range(rng.randint(1, 3))]
        vl = rng.randint(1, 8)
        n = rng.randint(1, 20)
        size = n + max([w] + reads) + 1
        data = [rng.randint(0, 9) for _ in range(size)]
        same = run_scalar(data, w, reads, n) == run_vector(data, w, reads, n, vl)
        if can_vectorize(w, reads, vl):
            assert same, (w, reads, vl, n)
