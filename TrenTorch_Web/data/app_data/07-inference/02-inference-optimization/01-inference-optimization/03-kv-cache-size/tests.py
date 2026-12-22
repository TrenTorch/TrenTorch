from _load import load_solution

_module = load_solution(__file__)
kv_cache_bytes = _module.kv_cache_bytes
max_batch = _module.max_batch
max_seq_len = _module.max_seq_len

GIB = 2 ** 30


def test_statement_examples():
    assert kv_cache_bytes(32, 32, 128, 4096, 1, 2) == 2 * GIB
    assert kv_cache_bytes(32, 8, 128, 4096, 1, 2) == GIB // 2
    assert max_batch(40 * GIB, 32, 32, 128, 4096, 2) == 20


def test_small_case_by_hand():
    # 2 * 1 layer * 1 head * 2 dim * 3 tokens * 1 batch * 4 bytes
    assert kv_cache_bytes(1, 1, 2, 3, 1, 4) == 48


def test_linear_in_sequence_batch_and_itemsize():
    base = kv_cache_bytes(8, 4, 64, 100, 2, 2)
    assert kv_cache_bytes(8, 4, 64, 200, 2, 2) == 2 * base
    assert kv_cache_bytes(8, 4, 64, 100, 4, 2) == 2 * base
    assert kv_cache_bytes(8, 4, 64, 100, 2, 4) == 2 * base


def test_grouped_query_attention_shrinks_the_cache_by_the_head_ratio():
    assert kv_cache_bytes(32, 32, 128, 2048, 4, 2) == 4 * kv_cache_bytes(32, 8, 128, 2048, 4, 2)


def test_max_batch_rounds_down():
    one = kv_cache_bytes(4, 2, 16, 100, 1, 2)
    assert max_batch(one * 7 + one - 1, 4, 2, 16, 100, 2) == 7
    assert max_batch(one - 1, 4, 2, 16, 100, 2) == 0
    assert max_batch(one, 4, 2, 16, 100, 2) == 1


def test_max_seq_len_rounds_down():
    token = kv_cache_bytes(4, 2, 16, 1, 3, 2)
    assert max_seq_len(token * 50, 4, 2, 16, 3, 2) == 50
    assert max_seq_len(token * 50 + token - 1, 4, 2, 16, 3, 2) == 50
    assert max_seq_len(token - 1, 4, 2, 16, 3, 2) == 0


def test_the_results_fit_and_one_more_does_not():
    free = 7 * GIB + 12345
    b = max_batch(free, 32, 8, 128, 4096, 2)
    assert kv_cache_bytes(32, 8, 128, 4096, b, 2) <= free < kv_cache_bytes(32, 8, 128, 4096, b + 1, 2)
    s = max_seq_len(free, 32, 8, 128, 4, 2)
    assert kv_cache_bytes(32, 8, 128, s, 4, 2) <= free < kv_cache_bytes(32, 8, 128, s + 1, 4, 2)


def test_exact_integers_for_huge_values():
    big = kv_cache_bytes(128, 128, 256, 10 ** 6, 64, 4)
    assert isinstance(big, int) and big == 2 * 128 * 128 * 256 * 10 ** 6 * 64 * 4
