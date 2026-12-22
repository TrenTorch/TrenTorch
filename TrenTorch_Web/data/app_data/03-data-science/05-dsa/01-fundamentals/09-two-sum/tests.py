import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def assert_valid(nums, target, result):
    assert isinstance(result, list) and len(result) == 2, result
    i, j = result
    assert 0 <= i < j < len(nums), result
    assert nums[i] + nums[j] == target, result


def test_basic_example():
    assert solve([2, 7, 11, 15], 9) == [0, 1]


def test_pair_in_the_middle():
    assert solve([3, 2, 4], 6) == [1, 2]


def test_equal_values_at_different_indices():
    assert solve([3, 3], 6) == [0, 1]


def test_an_element_is_not_paired_with_itself():
    # 3 + 3 = 6, but there is only one 3 here; the answer is 1 + 5
    assert solve([3, 1, 7, 8, 9, 5], 6) == [1, 5]


def test_negative_numbers_and_zero():
    assert solve([-1, -2, -3, -4, -5], -8) == [2, 4]
    assert solve([0, 4, 3, 0], 0) == [0, 3]
    assert solve([5, -2, 9, 11], 3) == [0, 1]


def test_result_is_in_increasing_order():
    nums = [15, 11, 7, 2]
    result = solve(nums, 9)
    assert result == [2, 3]


def test_pair_at_the_far_end():
    nums = list(range(100))
    nums[-2], nums[-1] = 1000, 2000
    assert solve(nums, 3000) == [98, 99]


def test_random_inputs_give_a_valid_pair():
    rng = random.Random(13)
    for _ in range(300):
        n = rng.randint(2, 40)
        nums = [rng.randint(-50, 50) for _ in range(n)]
        i, j = sorted(rng.sample(range(n), 2))
        target = nums[i] + nums[j]
        assert_valid(nums, target, solve(nums, target))


def test_large_input():
    n = 50000
    nums = list(range(n))
    nums[-1] = 10 ** 9
    nums[-2] = 10 ** 9 + 7
    target = nums[-1] + nums[-2]
    assert solve(nums, target) == [n - 2, n - 1]
