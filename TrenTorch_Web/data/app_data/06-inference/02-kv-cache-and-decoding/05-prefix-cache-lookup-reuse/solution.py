def _chained_hashes(tokens, block_size):
    hashes = []
    prev = "SEED"
    for start in range(0, len(tokens) - len(tokens) % block_size, block_size):
        block = tuple(tokens[start : start + block_size])
        prev = hash((prev, block))
        hashes.append(prev)
    return hashes


def prefix_cache_lookup(tokens: list, block_size: int, cache_store: list) -> dict:
    # The store we hand back contains strings, and callers pass it back in on
    # the next call, so turn every hash into a string before comparing.
    known = {str(entry) for entry in cache_store}
    hashes = [str(h) for h in _chained_hashes(tokens, block_size)]

    blocks_reused = 0
    for h in hashes:
        if h in known:
            blocks_reused += 1
        else:
            break

    reused_tokens = blocks_reused * block_size
    tokens_to_prefill = tokens[reused_tokens:]

    updated_store = known | set(hashes)

    return {
        "blocks_reused": blocks_reused,
        "reused_tokens": reused_tokens,
        "tokens_to_prefill": tokens_to_prefill,
        "updated_cache_store": sorted(updated_store),
    }
