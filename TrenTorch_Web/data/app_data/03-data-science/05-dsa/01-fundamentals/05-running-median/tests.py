import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def brute(nums):
    out = []
    for i in range(1, len(nums) + 1):
        s = sorted(nums[:i])
        mid = len(s) // 2
        out.append(s[mid] if len(s) % 2 else (s[mid - 1] + s[mid]) / 2)
    return out


def test_ascending_example():
    assert solve([1, 2, 3]) == [1, 1.5, 2]


def test_unsorted_example():
    assert solve([5, 1, 3]) == [5, 3, 3]


def test_empty_and_single():
    assert solve([]) == []
    assert solve([42]) == [42]


def test_two_numbers_average():
    assert solve([1, 4]) == [1, 2.5]


def test_duplicates():
    assert solve([2, 2, 2, 2]) == [2, 2, 2, 2]
    assert solve([1, 1, 2, 2]) == [1, 1, 1, 1.5]


def test_negative_numbers():
    assert solve([-1, -2, -3, -4]) == [-1, -1.5, -2, -2.5]


def test_descending_input():
    assert solve([5, 4, 3, 2, 1]) == [5, 4.5, 4, 3.5, 3]


def test_extremes_arriving_late():
    assert solve([10, 10, 10, 1, 100]) == [10, 10, 10, 10, 10]
    assert solve([1, 2, 3, 100, 200, 300]) == [1, 1.5, 2, 2.5, 3, 51.5]


def test_does_not_modify_the_input():
    nums = [3, 1, 2]
    solve(nums)
    assert nums == [3, 1, 2]


def test_random_against_sorting_every_time():
    rng = random.Random(9)
    for _ in range(60):
        n = rng.randint(1, 80)
        hi = rng.choice([3, 10, 1000])
        nums = [rng.randint(-hi, hi) for _ in range(n)]
        assert solve(nums) == brute(nums), nums


def test_large_input():
    rng = random.Random(1)
    nums = [rng.randint(-10**6, 10**6) for _ in range(100000)]
    result = solve(nums)
    assert len(result) == 100000
    assert result[0] == nums[0]
    s = sorted(nums)
    assert result[-1] == (s[49999] + s[50000]) / 2
