import numpy as np


def column_parallel(x, W, parts):
    if parts > W.shape[1]:
        raise ValueError("more parts than output columns")
    blocks = np.array_split(W, parts, axis=1)
    return np.concatenate([x @ block for block in blocks], axis=-1)


def row_parallel(x, W, parts):
    if parts > W.shape[0]:
        raise ValueError("more parts than input rows")
    w_blocks = np.array_split(W, parts, axis=0)
    x_blocks = np.array_split(x, parts, axis=1)
    total = None
    for xb, wb in zip(x_blocks, w_blocks):
        partial = xb @ wb
        total = partial if total is None else total + partial
    return total


def comm_bytes(kind, batch, d_out, parts, itemsize):
    if kind not in ("column", "row"):
        raise ValueError("kind must be 'column' or 'row'")
    gather = (parts - 1) / parts * batch * d_out * itemsize
    return gather if kind == "column" else 2 * gather
