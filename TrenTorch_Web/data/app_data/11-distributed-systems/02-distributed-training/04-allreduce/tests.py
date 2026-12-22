import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve


def column_sums(vectors):
    return [sum(col) for col in zip(*vectors)]


def test_statement_example():
    result, log = solve([[1, 2], [10, 20]])
    assert result == [[11, 22], [11, 22]]
    assert log == [
        ("reduce-scatter", 0, 0, 1, 0),
        ("reduce-scatter", 0, 1, 0, 1),
        ("all-gather", 0, 0, 1, 1),
        ("all-gather", 0, 1, 0, 0),
    ]


def test_single_worker():
    result, log = solve([[1, 2, 3]])
    assert result == [[1, 2, 3]]
    assert log == []


def test_every_worker_ends_with_the_sum():
    rng = random.Random(1)
    for n in (2, 3, 4, 5, 8):
        for k in (1, 3):
            vectors = [[rng.randint(-50, 50) for _ in range(n * k)] for _ in range(n)]
            result, _ = solve(vectors)
            expected = column_sums(vectors)
            assert len(result) == n
            for r in range(n):
                assert result[r] == expected


def test_floats():
    vectors = [[0.5, 1.5, 2.5, 3.5], [1.0, 1.0, 1.0, 1.0]]
    result, _ = solve(vectors)
    assert result == [[1.5, 2.5, 3.5, 4.5]] * 2


def test_message_count_and_neighbours():
    n = 6
    vectors = [[r] * n for r in range(n)]
    _, log = solve(vectors)
    assert len(log) == 2 * n * (n - 1)
    for phase, step, src, dst, chunk in log:
        assert dst == (src + 1) % n
        assert 0 <= step < n - 1
        expected = (src - step) % n if phase == "reduce-scatter" else (src + 1 - step) % n
        assert chunk == expected


def test_log_order():
    _, log = solve([[r] * 4 for r in range(4)])
    assert [m[0] for m in log] == ["reduce-scatter"] * 12 + ["all-gather"] * 12
    keys = [(m[0] != "reduce-scatter", m[1], m[2]) for m in log]
    assert keys == sorted(keys)


def test_each_message_is_one_chunk_of_traffic():
    # per worker: 2 * (n - 1) chunks sent, each 1/n of the vector
    n = 5
    _, log = solve([[1] * n for _ in range(n)])
    sent = [sum(1 for m in log if m[2] == r) for r in range(n)]
    assert sent == [2 * (n - 1)] * n


def test_input_is_not_modified():
    vectors = [[1, 2, 3, 4], [5, 6, 7, 8]]
    solve(vectors)
    assert vectors == [[1, 2, 3, 4], [5, 6, 7, 8]]


def test_length_must_be_a_multiple_of_the_workers():
    with pytest.raises(ValueError):
        solve([[1, 2, 3], [4, 5, 6]])


def test_workers_send_what_they_had_at_the_start_of_the_step():
    # With distinct powers of two a worker that forwards a value it just received in the same
    # step would produce a wrong total.
    n = 4
    vectors = [[1 << (8 * r + c) for c in range(n)] for r in range(n)]
    result, _ = solve(vectors)
    assert result[0] == column_sums(vectors)
    assert result == [result[0]] * n
