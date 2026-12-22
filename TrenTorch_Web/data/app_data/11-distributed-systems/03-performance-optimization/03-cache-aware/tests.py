import random
import time

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
matrix_addresses = _module.matrix_addresses


def brute(addresses, line_size, num_lines):
    cache = []          # most recently used last
    misses = 0
    for a in addresses:
        line = a // line_size
        if line in cache:
            cache.remove(line)
        else:
            misses += 1
            if len(cache) == num_lines:
                cache.pop(0)
        cache.append(line)
    return misses


def test_statement_examples():
    assert solve([0, 1, 2, 3, 4, 5, 6, 7], 4, 1) == 2
    assert solve([0, 4, 0, 4], 4, 1) == 4
    assert solve([0, 4, 0, 4], 4, 2) == 2
    assert matrix_addresses(2, 3, "col") == [0, 3, 1, 4, 2, 5]
    assert matrix_addresses(2, 3, "row") == [0, 1, 2, 3, 4, 5]


def test_no_accesses():
    assert solve([], 4, 2) == 0


def test_repeated_access_to_one_line():
    assert solve([0, 1, 2, 3, 0, 1, 2, 3], 4, 1) == 1


def test_a_line_that_is_used_again_is_kept():
    # line 0 is used again before two other lines arrive, so it stays most recent
    assert solve([0, 4, 0, 8, 0, 4], 4, 2) == 4


def test_lru_evicts_the_least_recently_used_line():
    # cache of 2: after 0,4,0 the oldest is line 1 (address 4); 8 evicts it; then 4 misses again
    assert solve([0, 4, 0, 8, 4], 4, 2) == 4
    # and 0 was kept, so reading it now is a hit
    assert solve([0, 4, 0, 8, 0], 4, 2) == 3


def test_every_access_a_miss_when_the_cache_is_too_small():
    assert solve([0, 4, 8, 12, 0, 4, 8, 12], 4, 3) == 8


def test_row_versus_column_order():
    rows = cols = 64
    row = solve(matrix_addresses(rows, cols, "row"), 16, 8)
    col = solve(matrix_addresses(rows, cols, "col"), 16, 8)
    assert row == 256
    assert col == 4096


def test_a_cache_big_enough_for_a_column_removes_the_penalty():
    # 64 rows x 64 cols, line 16: a column walk touches 64 lines per column; 4 lines per row group
    col_big = solve(matrix_addresses(64, 64, "col"), 16, 64 * 4)
    assert col_big == 256


def test_matrix_addresses_cover_the_matrix_once():
    for order in ("row", "col"):
        addrs = matrix_addresses(5, 7, order)
        assert sorted(addrs) == list(range(35))


def test_bad_order():
    with pytest.raises(ValueError):
        matrix_addresses(2, 2, "diag")


def test_against_a_brute_force_cache():
    rng = random.Random(5)
    for _ in range(300):
        line_size = rng.randint(1, 8)
        num_lines = rng.randint(1, 6)
        addresses = [rng.randint(0, 60) for _ in range(rng.randint(0, 80))]
        assert solve(addresses, line_size, num_lines) == brute(addresses, line_size, num_lines)


def test_a_million_accesses_are_fast():
    addresses = matrix_addresses(1000, 1000, "row")
    start = time.perf_counter()
    misses = solve(addresses, 16, 64)
    assert time.perf_counter() - start < 10
    assert misses == 1000 * 1000 // 16
