import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
ListNode = _module.ListNode


def build(digits):
    """Digits least significant first: [2, 4, 3] is 2 -> 4 -> 3."""
    head = None
    for d in reversed(digits):
        head = ListNode(d, head)
    return head


def digits_of(node):
    out = []
    while node is not None:
        out.append(node.val)
        node = node.next
        assert len(out) < 100000, "the result list is endless (a cycle?)"
    return out


def number_to_digits(n):
    return [int(c) for c in reversed(str(n))]


def test_classic_example():
    assert digits_of(solve(build([2, 4, 3]), build([5, 6, 4]))) == [7, 0, 8]


def test_carry_grows_the_list():
    assert digits_of(solve(build([9, 9, 9]), build([1]))) == [0, 0, 0, 1]


def test_zero_plus_zero():
    assert digits_of(solve(build([0]), build([0]))) == [0]


def test_different_lengths():
    assert digits_of(solve(build([1]), build([9, 9]))) == [0, 0, 1]
    assert digits_of(solve(build([9, 9]), build([1]))) == [0, 0, 1]
    assert digits_of(solve(build([5, 1, 7]), build([4]))) == [9, 1, 7]


def test_single_digits_with_carry():
    assert digits_of(solve(build([5]), build([5]))) == [0, 1]
    assert digits_of(solve(build([9]), build([9]))) == [8, 1]


def test_zero_plus_a_number():
    assert digits_of(solve(build([0]), build([7, 3]))) == [7, 3]
    assert digits_of(solve(build([7, 3]), build([0]))) == [7, 3]


def test_result_is_a_proper_list():
    result = solve(build([2, 4, 3]), build([5, 6, 4]))
    assert isinstance(result, ListNode)
    node = result
    while node.next is not None:
        node = node.next
    assert node.next is None


def test_long_lists_with_a_full_carry_chain():
    n = 5000
    result = solve(build([9] * n), build([1]))
    assert digits_of(result) == [0] * n + [1]


def test_random_against_integer_arithmetic():
    rng = random.Random(3)
    for _ in range(300):
        a = rng.randint(0, 10 ** rng.randint(1, 40))
        b = rng.randint(0, 10 ** rng.randint(1, 40))
        got = digits_of(solve(build(number_to_digits(a)), build(number_to_digits(b))))
        assert got == number_to_digits(a + b), (a, b, got)
