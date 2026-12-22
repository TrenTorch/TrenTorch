"""
pytest tests.py
"""

from _load import load_solution

_module = load_solution(__file__)
prefix_cache_lookup = _module.prefix_cache_lookup
_chained_hashes = _module._chained_hashes


def test_no_match_empty_store():
    result = prefix_cache_lookup([9, 9, 9, 9], block_size=2, cache_store=[])
    assert result["blocks_reused"] == 0
    assert result["reused_tokens"] == 0
    assert result["tokens_to_prefill"] == [9, 9, 9, 9]


def test_full_match_reuses_everything():
    existing = _chained_hashes([1, 2, 3, 4], block_size=2)
    result = prefix_cache_lookup([1, 2, 3, 4], block_size=2, cache_store=existing)
    assert result["blocks_reused"] == 2
    assert result["reused_tokens"] == 4
    assert result["tokens_to_prefill"] == []


def test_partial_prefix_match():
    existing = _chained_hashes([1, 2, 3, 4], block_size=2)
    result = prefix_cache_lookup([1, 2, 3, 4, 5, 6], block_size=2, cache_store=existing)
    assert result["blocks_reused"] == 2
    assert result["reused_tokens"] == 4
    assert result["tokens_to_prefill"] == [5, 6]


def test_trailing_partial_block_never_counts_as_reused():
    existing = _chained_hashes([1, 2], block_size=2)
    result = prefix_cache_lookup([1, 2, 3], block_size=2, cache_store=existing)
    assert result["blocks_reused"] == 1
    assert result["reused_tokens"] == 2
    assert result["tokens_to_prefill"] == [3]


def test_divergent_second_block_does_not_produce_false_hit():
    # A later block that happens to look identical to some unrelated
    # cached block must NOT count as a hit if the chain leading to it
    # differs -- otherwise this would be plain block dedup, not prefix caching.
    existing = _chained_hashes([1, 2, 3, 4], block_size=2)  # chain via [1,2] then [3,4]
    # New request diverges after the first block: [1,2] then [9,9], but a
    # totally different earlier chain happens to also produce [9,9] as its
    # SECOND block somewhere else in the store -- must still not match here
    # since the chained hash incorporates the full prefix.
    result = prefix_cache_lookup([1, 2, 9, 9], block_size=2, cache_store=existing)
    assert result["blocks_reused"] == 1  # only the first block ([1,2]) matches
    assert result["tokens_to_prefill"] == [9, 9]


def test_updated_store_includes_new_hashes():
    result = prefix_cache_lookup([5, 6, 7, 8], block_size=2, cache_store=[])
    new_hashes = _chained_hashes([5, 6, 7, 8], block_size=2)
    assert set(result["updated_cache_store"]) == {str(h) for h in new_hashes}


def test_the_store_it_returns_works_as_the_next_request_store():
    # A real cache keeps the store between requests, so the strings it returns must be
    # usable as the input of the next call.
    first = prefix_cache_lookup([1, 2, 3, 4], block_size=2, cache_store=[])
    second = prefix_cache_lookup(
        [1, 2, 3, 4, 5, 6], block_size=2, cache_store=first["updated_cache_store"]
    )
    assert second["blocks_reused"] == 2
    assert second["tokens_to_prefill"] == [5, 6]


def test_block_hashes_do_not_change_between_runs():
    # Python's built-in hash() of a string is different in every process, which would make a
    # store saved to disk useless after a restart. These digests (SHA-256 of "SEED|1,2", then of
    # "<that digest>|3,4") must be the same everywhere.
    hashes = _chained_hashes([1, 2, 3, 4], block_size=2)
    assert hashes == [
        "31c353c25f87a878d06fec1a17c74f63bcd0730e623c3ff4a37200e0d38d8e51",
        "55a0256ebb37392dd0a7102430678fb558cdfd69ca2f5c79a4747d8c214ddfc5",
    ]
