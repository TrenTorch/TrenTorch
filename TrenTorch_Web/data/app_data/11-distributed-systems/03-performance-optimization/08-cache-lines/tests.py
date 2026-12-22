import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
align_up = _module.align_up
shares_line = _module.shares_line


def lines(address, size, line_size):
    return {b // line_size for b in range(address, address + size)}


def test_statement_examples():
    assert solve(0, 64) == 1
    assert solve(60, 8) == 2
    assert solve(10, 200) == 4
    assert align_up(100, 64) == 128
    assert align_up(128, 64) == 128
    assert shares_line(0, 8, 8) is True
    assert shares_line(0, 64, 8) is False


def test_single_byte_and_exact_line():
    assert solve(63, 1) == 1
    assert solve(64, 1) == 1
    assert solve(64, 64) == 1
    assert solve(63, 2) == 2
    assert solve(1, 64) == 2


def test_other_line_sizes():
    assert solve(0, 32, 32) == 1
    assert solve(30, 4, 32) == 2
    assert solve(0, 100, 30) == 4
    assert solve(29, 2, 30) == 2


def test_solve_against_enumeration():
    rng = random.Random(1)
    for _ in range(500):
        line = rng.choice([1, 8, 16, 30, 64, 128])
        address = rng.randint(0, 1000)
        size = rng.randint(1, 400)
        assert solve(address, size, line) == len(lines(address, size, line))


def test_align_up_basics():
    assert align_up(0, 64) == 0
    assert align_up(1, 64) == 64
    assert align_up(63, 64) == 64
    assert align_up(65, 64) == 128
    assert align_up(7, 1) == 7


def test_align_up_for_alignments_that_are_not_powers_of_two():
    assert align_up(10, 6) == 12
    assert align_up(12, 6) == 12
    assert align_up(13, 6) == 18
    assert align_up(100, 48) == 144


def test_align_up_properties():
    rng = random.Random(2)
    for _ in range(500):
        alignment = rng.randint(1, 200)
        address = rng.randint(0, 10 ** 6)
        r = align_up(address, alignment)
        assert r % alignment == 0
        assert address <= r < address + alignment


def test_aligned_data_never_straddles():
    for size in (1, 8, 16, 32, 64):
        for k in range(10):
            assert solve(k * 64, size) == 1


def test_shares_line_cases():
    assert shares_line(0, 63, 1) is True
    assert shares_line(63, 64, 1) is False
    assert shares_line(60, 70, 8) is True       # the first access crosses into the second line
    assert shares_line(0, 128, 8) is False
    assert shares_line(5, 5, 8) is True


def test_padding_to_a_line_removes_false_sharing():
    counters = [i * 8 for i in range(8)]                    # 8 counters of 8 bytes packed together
    assert all(shares_line(a, b, 8) for a in counters for b in counters)
    padded = [i * 64 for i in range(8)]
    assert not any(shares_line(a, b, 8) for a in padded for b in padded if a != b)


def test_shares_line_against_enumeration():
    rng = random.Random(3)
    for _ in range(500):
        line = rng.choice([8, 16, 30, 64])
        a, b = rng.randint(0, 500), rng.randint(0, 500)
        size = rng.randint(1, 100)
        expected = bool(lines(a, size, line) & lines(b, size, line))
        assert shares_line(a, b, size, line) is expected
        assert shares_line(b, a, size, line) is expected
