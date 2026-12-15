import numpy as np


def _softmax(x):
    e = np.exp(x - np.max(x, axis=-1, keepdims=True))
    return e / np.sum(e, axis=-1, keepdims=True)


def mot_decoupled_global_attention(x, modality_ids, attn_params, num_heads):
    x = np.asarray(x, dtype=float)
    modality_ids = np.asarray(modality_ids)
    S, D = x.shape
    d_head = D // num_heads

    Q = np.zeros((S, D), dtype=float)
    K = np.zeros((S, D), dtype=float)
    V = np.zeros((S, D), dtype=float)

    for m, w in attn_params.items():
        mask = modality_ids == m
        if not np.any(mask):
            continue
        xm = x[mask]
        Q[mask] = xm @ np.asarray(w["w_q"], dtype=float)
        K[mask] = xm @ np.asarray(w["w_k"], dtype=float)
        V[mask] = xm @ np.asarray(w["w_v"], dtype=float)

    Qh = Q.reshape(S, num_heads, d_head).transpose(1, 0, 2)
    Kh = K.reshape(S, num_heads, d_head).transpose(1, 0, 2)
    Vh = V.reshape(S, num_heads, d_head).transpose(1, 0, 2)

    scores = (Qh @ Kh.transpose(0, 2, 1)) / np.sqrt(float(d_head))
    causal_mask = np.triu(np.full((S, S), -np.inf, dtype=float), k=1)
    weights = _softmax(scores + causal_mask[None, :, :])
    context = (weights @ Vh).transpose(1, 0, 2).reshape(S, D)

    out = np.zeros((S, D), dtype=float)
    for m, w in attn_params.items():
        mask = modality_ids == m
        if not np.any(mask):
            continue
        out[mask] = context[mask] @ np.asarray(w["w_o"], dtype=float)

    return out
