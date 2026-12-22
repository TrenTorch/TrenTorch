import random
from itertools import combinations

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def is_subsequence(small, big):
    it = iter(big)
    return all(ch in it for ch in small)


def brute(a, b):
    """Try every subsequence of a, longest first."""
    for length in range(len(a), -1, -1):
        for idx in combinations(range(len(a)), length):
            if is_subsequence("".join(a[i] for i in idx), b):
                return length
    return 0


def test_classic_examples():
    assert solve("abcde", "ace") == 3
    assert solve("AGGTAB", "GXTXAYB") == 4


def test_identical_strings():
    assert solve("abc", "abc") == 3


def test_nothing_in_common():
    assert solve("abc", "def") == 0


def test_empty_strings():
    assert solve("", "") == 0
    assert solve("abc", "") == 0
    assert solve("", "abc") == 0


def test_one_character():
    assert solve("a", "a") == 1
    assert solve("a", "b") == 0
    assert solve("a", "bab") == 1


def test_order_matters_for_a_subsequence():
    assert solve("abc", "cba") == 1
    assert solve("abcd", "dcba") == 1


def test_symmetry():
    assert solve("AGGTAB", "GXTXAYB") == solve("GXTXAYB", "AGGTAB")
    assert solve("xyz", "axbyczd") == solve("axbyczd", "xyz") == 3


def test_repeated_characters():
    assert solve("aaaa", "aa") == 2
    assert solve("aab", "azab") == 3
    assert solve("abab", "baba") == 3


def test_case_matters():
    assert solve("ABC", "abc") == 0
    assert solve("aBc", "abc") == 2


def test_one_is_a_subsequence_of_the_other():
    assert solve("abcdefgh", "aceg") == 4
    assert solve("aceg", "abcdefgh") == 4


def test_random_against_trying_every_subsequence():
    rng = random.Random(27)
    for _ in range(300):
        a = "".join(rng.choice("abc") for _ in range(rng.randint(0, 10)))
        b = "".join(rng.choice("abc") for _ in range(rng.randint(0, 10)))
        assert solve(a, b) == brute(a, b), (a, b)


def test_large_inputs():
    a = "ab" * 1000
    b = "ba" * 1000
    assert solve(a, b) == 1999
    c = "x" * 2000
    assert solve(c, c) == 2000
    assert solve(c, "y" * 2000) == 0
