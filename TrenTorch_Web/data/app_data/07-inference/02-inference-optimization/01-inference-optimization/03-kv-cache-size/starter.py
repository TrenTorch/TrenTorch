def kv_cache_bytes(layers: int, kv_heads: int, head_dim: int, seq_len: int, batch: int, itemsize: int) -> int:
    """2 * layers * kv_heads * head_dim * seq_len * batch * itemsize"""
    # TODO
    pass


def max_batch(free_bytes: int, layers: int, kv_heads: int, head_dim: int, seq_len: int, itemsize: int) -> int:
    """How many sequences of length seq_len fit in free_bytes (rounded down)."""
    # TODO
    pass


def max_seq_len(free_bytes: int, layers: int, kv_heads: int, head_dim: int, batch: int, itemsize: int) -> int:
    """The longest sequence (tokens) that fits for `batch` sequences (rounded down)."""
    # TODO
    pass
