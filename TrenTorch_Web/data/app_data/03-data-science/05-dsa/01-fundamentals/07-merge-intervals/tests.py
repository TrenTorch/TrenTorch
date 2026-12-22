import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def brute(intervals):
    """Merge any overlapping pair again and again until nothing overlaps."""
    items = [list(iv) for iv in intervals]
    changed = True
    while changed:
        changed = False
        for i in range(len(items)):
            for j in range(i + 1, len(items)):
                a, b = items[i], items[j]
                if a[0] <= b[1] and b[0] <= a[1]:
                    items[i] = [min(a[0], b[0]), max(a[1], b[1])]
                    del items[j]
                    changed = True
                    break
            if changed:
                break
    return sorted(items)


def test_classic_example():
    assert solve([[1, 3], [2, 6], [8, 10], [15, 18]]) == [[1, 6], [8, 10], [15, 18]]


def test_touching_intervals_merge():
    assert solve([[1, 4], [4, 5]]) == [[1, 5]]


def test_separate_intervals_stay_separate():
    assert solve([[1, 2], [3, 4]]) == [[1, 2], [3, 4]]


def test_unsorted_input():
    assert solve([[8, 10], [1, 3], [2, 6]]) == [[1, 6], [8, 10]]
    assert solve([[5, 6], [1, 2], [3, 4]]) == [[1, 2], [3, 4], [5, 6]]


def test_interval_inside_another():
    assert solve([[1, 10], [2, 3], [4, 5]]) == [[1, 10]]
    assert solve([[2, 3], [1, 10]]) == [[1, 10]]


def test_chain_of_overlaps_collapses():
    assert solve([[1, 3], [2, 4], [3, 5], [4, 6]]) == [[1, 6]]


def test_empty_and_single():
    assert solve([]) == []
    assert solve([[4, 7]]) == [[4, 7]]


def test_duplicates_and_points():
    assert solve([[2, 2], [2, 2], [2, 2]]) == [[2, 2]]
    assert solve([[1, 1], [2, 2], [1, 1]]) == [[1, 1], [2, 2]]


def test_negative_values():
    assert solve([[-5, -1], [-3, 2], [4, 6]]) == [[-5, 2], [4, 6]]


def test_input_is_not_modified():
    data = [[8, 10], [1, 3], [2, 6]]
    solve(data)
    assert data == [[8, 10], [1, 3], [2, 6]]


def test_result_is_independent_of_the_input_lists():
    data = [[1, 3]]
    result = solve(data)
    result[0][1] = 99
    assert data == [[1, 3]]


def test_random_against_repeated_merging():
    rng = random.Random(21)
    for _ in range(300):
        n = rng.randint(0, 12)
        intervals = []
        for _ in range(n):
            a = rng.randint(-15, 15)
            intervals.append([a, a + rng.randint(0, 6)])
        assert solve(intervals) == brute(intervals), intervals


def test_large_input():
    rng = random.Random(2)
    intervals = []
    for i in range(100000):
        start = i * 3
        intervals.append([start, start + rng.choice([1, 2, 3, 4])])
    rng.shuffle(intervals)
    result = solve(intervals)
    assert result == sorted(result)
    for a, b in zip(result, result[1:]):
        assert a[1] < b[0]
