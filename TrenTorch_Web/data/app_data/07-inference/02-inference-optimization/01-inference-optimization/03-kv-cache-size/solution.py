def kv_cache_bytes(layers, kv_heads, head_dim, seq_len, batch, itemsize):
    return 2 * layers * kv_heads * head_dim * seq_len * batch * itemsize


def max_batch(free_bytes, layers, kv_heads, head_dim, seq_len, itemsize):
    return free_bytes // kv_cache_bytes(layers, kv_heads, head_dim, seq_len, 1, itemsize)


def max_seq_len(free_bytes, layers, kv_heads, head_dim, batch, itemsize):
    return free_bytes // kv_cache_bytes(layers, kv_heads, head_dim, 1, batch, itemsize)
