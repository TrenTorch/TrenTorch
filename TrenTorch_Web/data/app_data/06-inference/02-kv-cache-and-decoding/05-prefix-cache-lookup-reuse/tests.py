"""
pytest data/app_data/06-inference/02-kv-cache-and-decoding/05-prefix-cache-lookup-reuse/tests.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from _load import load_solution  # noqa: E402

_module = load_solution(f"06-inference/02-kv-cache-and-decoding/{Path(__file__).resolve().parent.name}")
prefix_cache_lookup = _module.prefix_cache_lookup


# Stores always come from prefix_cache_lookup itself, so the tests work with any
# deterministic hash and never rely on a particular hash function or helper name.
def _store_after(tokens, block_size=2, store=()):
    outcome = prefix_cache_lookup(list(tokens), block_size=block_size, cache_store=list(store))
    return outcome["updated_cache_store"]


def test_no_match_empty_store():
    result = prefix_cache_lookup([9, 9, 9, 9], block_size=2, cache_store=[])
    assert result["blocks_reused"] == 0
    assert result["reused_tokens"] == 0
    assert result["tokens_to_prefill"] == [9, 9, 9, 9]


def test_full_match_reuses_everything():
    stored = _store_after([1, 2, 3, 4])
    result = prefix_cache_lookup([1, 2, 3, 4], block_size=2, cache_store=stored)
    assert result["blocks_reused"] == 2
    assert result["reused_tokens"] == 4
    assert result["tokens_to_prefill"] == []


def test_partial_prefix_match():
    stored = _store_after([1, 2, 3, 4])
    result = prefix_cache_lookup([1, 2, 3, 4, 5, 6], block_size=2, cache_store=stored)
    assert result["blocks_reused"] == 2
    assert result["reused_tokens"] == 4
    assert result["tokens_to_prefill"] == [5, 6]


def test_trailing_partial_block_never_counts_as_reused():
    stored = _store_after([1, 2])
    result = prefix_cache_lookup([1, 2, 3], block_size=2, cache_store=stored)
    assert result["blocks_reused"] == 1
    assert result["reused_tokens"] == 2
    assert result["tokens_to_prefill"] == [3]


def test_divergent_second_block_does_not_produce_false_hit():
    stored = _store_after([1, 2, 3, 4])  # chain: [1,2] then [3,4]
    result = prefix_cache_lookup([1, 2, 9, 9], block_size=2, cache_store=stored)
    assert result["blocks_reused"] == 1  # only the first block ([1,2]) matches
    assert result["tokens_to_prefill"] == [9, 9]


def test_blocks_are_only_reused_after_the_same_earlier_blocks():
    # The store has blocks [3,4] and [1,2], but reached in the opposite order.
    # Looking blocks up one by one would reuse both; a chained hash reuses none.
    stored = _store_after([3, 4, 1, 2])
    outcome = prefix_cache_lookup([1, 2, 3, 4], block_size=2, cache_store=stored)
    assert outcome["blocks_reused"] == 0
    assert outcome["tokens_to_prefill"] == [1, 2, 3, 4]


def test_store_gains_one_entry_for_each_complete_block():
    assert len(_store_after([5, 6, 7, 8])) == 2
    assert len(_store_after([1, 2, 3])) == 1  # the left-over [3] is not stored


def test_earlier_entries_survive_and_repeats_are_not_duplicated():
    first = _store_after([1, 2])
    combined = _store_after([9, 9], store=first)
    assert set(first) <= set(combined)
    assert len(combined) == 2
    assert _store_after([1, 2], store=first) == first
