import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def brute(s):
    best = ""
    for i in range(len(s)):
        for j in range(i + 1, len(s) + 1):
            part = s[i:j]
            if part == part[::-1] and len(part) > len(best):
                best = part
    return best


def test_classic_examples():
    assert solve("babad") == "bab"
    assert solve("cbbd") == "bb"


def test_single_character_and_empty():
    assert solve("a") == "a"
    assert solve("") == ""


def test_no_longer_palindrome_returns_the_first_character():
    assert solve("abcd") == "a"
    assert solve("xyz") == "x"


def test_whole_string_is_a_palindrome():
    assert solve("racecar") == "racecar"
    assert solve("abba") == "abba"


def test_even_and_odd_lengths():
    assert solve("xabbay") == "abba"
    assert solve("xabay") == "aba"


def test_ties_keep_the_earliest_start():
    assert solve("abcbadefed") == "abcba"
    assert solve("aabb") == "aa"
    assert solve("abab") == "aba"


def test_case_matters():
    assert solve("Aa") == "A"
    assert solve("AbBa") == "A"


def test_palindrome_at_the_end():
    assert solve("abcdeffedcb") == "bcdeffedcb"


def test_repeated_character():
    assert solve("a" * 2000) == "a" * 2000


def test_random_against_checking_every_substring():
    rng = random.Random(17)
    for _ in range(400):
        n = rng.randint(0, 14)
        alphabet = rng.choice(["ab", "abc", "abcdef"])
        s = "".join(rng.choice(alphabet) for _ in range(n))
        assert solve(s) == brute(s), s


def test_long_input_is_fast_enough():
    s = "ab" * 1000 + "x" + "ba" * 1000
    result = solve(s)
    assert result == s
    t = "".join(chr(97 + (i * 7 + i // 3) % 26) for i in range(2500))
    assert len(solve(t)) >= 1
