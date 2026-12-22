import random
import time

from _load import load_solution

_module = load_solution(__file__)
SparseVector = _module.SparseVector


def dense_dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def test_statement_example():
    a = SparseVector([1, 0, 0, 2, 3])
    b = SparseVector([0, 3, 0, 4, 0])
    assert a.dot(b) == 8


def test_all_zero_vector():
    assert SparseVector([0, 0, 0]).dot(SparseVector([1, 2, 3])) == 0
    assert SparseVector([1, 2, 3]).dot(SparseVector([0, 0, 0])) == 0
    assert SparseVector([0, 0]).dot(SparseVector([0, 0])) == 0


def test_no_overlap_gives_zero():
    assert SparseVector([1, 0, 1, 0]).dot(SparseVector([0, 1, 0, 1])) == 0


def test_dense_vectors_still_work():
    assert SparseVector([1, 2, 3]).dot(SparseVector([4, 5, 6])) == 32


def test_negative_values_and_cancellation():
    assert SparseVector([1, -2, 3]).dot(SparseVector([4, 5, -6])) == 4 - 10 - 18
    assert SparseVector([2, 0, -2]).dot(SparseVector([1, 9, 1])) == 0


def test_single_element():
    assert SparseVector([5]).dot(SparseVector([7])) == 35
    assert SparseVector([0]).dot(SparseVector([7])) == 0


def test_dot_is_symmetric():
    a = SparseVector([0, 4, 0, 0, 7, 0, 1])
    b = SparseVector([3, 0, 0, 0, 2, 5, 0])
    assert a.dot(b) == b.dot(a) == 14


def test_dot_does_not_change_the_vectors():
    a = SparseVector([1, 0, 2])
    b = SparseVector([3, 0, 4])
    first = a.dot(b)
    assert a.dot(b) == first == 11
    assert b.dot(a) == 11


def test_a_vector_with_itself():
    a = SparseVector([3, 0, 4])
    assert a.dot(a) == 25


def test_the_original_list_is_not_needed_afterwards():
    nums = [1, 0, 2]
    a = SparseVector(nums)
    nums[0] = 100  # changing the caller's list must not change the vector
    assert a.dot(SparseVector([1, 0, 1])) == 3


def test_random_against_the_dense_formula():
    rng = random.Random(15)
    for _ in range(300):
        n = rng.randint(1, 30)
        density = rng.choice([0.1, 0.3, 0.8])
        a = [rng.randint(-9, 9) if rng.random() < density else 0 for _ in range(n)]
        b = [rng.randint(-9, 9) if rng.random() < density else 0 for _ in range(n)]
        assert SparseVector(a).dot(SparseVector(b)) == dense_dot(a, b), (a, b)


def test_huge_sparse_vectors():
    rng = random.Random(4)
    n = 2_000_000
    a = [0] * n
    b = [0] * n
    shared = rng.sample(range(n), 50)
    for i in shared:
        a[i] = rng.randint(1, 9)
        b[i] = rng.randint(1, 9)
    for i in rng.sample(range(n), 200):
        if a[i] == 0:
            a[i] = rng.randint(-9, 9)
    expected = sum(a[i] * b[i] for i in shared)
    va, vb = SparseVector(a), SparseVector(b)
    # One dot product over 2 million values: touching every position (or every
    # stored zero) takes about a tenth of a second or more. Following only the
    # ~250 non-zeros takes microseconds.
    start = time.perf_counter()
    assert va.dot(vb) == expected
    assert time.perf_counter() - start < 0.05, "dot() must not look at the zeros"
    for _ in range(2000):
        assert va.dot(vb) == expected
