import numpy as np


def _rmsnorm(x, gamma, eps=1e-6):
    rms = np.sqrt(np.mean(x * x, axis=-1, keepdims=True) + eps)
    return (x / rms) * gamma


def _silu(z):
    sig = np.where(z >= 0, 1.0 / (1.0 + np.exp(-z)), np.exp(z) / (1.0 + np.exp(z)))
    return z * sig


def _softmax(x):
    e = np.exp(x - np.max(x, axis=-1, keepdims=True))
    return e / np.sum(e, axis=-1, keepdims=True)


def mot_block_forward(x, modality_ids, block_params, num_heads, eps=1e-6):
    x = np.asarray(x, dtype=float)
    modality_ids = np.asarray(modality_ids)
    S, D = x.shape
    d_head = D // num_heads

    x_norm = np.zeros_like(x)
    Q = np.zeros((S, D), dtype=float)
    K = np.zeros((S, D), dtype=float)
    V = np.zeros((S, D), dtype=float)

    for m, p in block_params.items():
        mask = modality_ids == m
        if not np.any(mask):
            continue
        xm = _rmsnorm(x[mask], np.asarray(p["attn_norm"], dtype=float), eps=eps)
        x_norm[mask] = xm
        Q[mask] = xm @ np.asarray(p["w_q"], dtype=float)
        K[mask] = xm @ np.asarray(p["w_k"], dtype=float)
        V[mask] = xm @ np.asarray(p["w_v"], dtype=float)

    Qh = Q.reshape(S, num_heads, d_head).transpose(1, 0, 2)
    Kh = K.reshape(S, num_heads, d_head).transpose(1, 0, 2)
    Vh = V.reshape(S, num_heads, d_head).transpose(1, 0, 2)

    scores = (Qh @ Kh.transpose(0, 2, 1)) / np.sqrt(float(d_head))
    causal_mask = np.triu(np.full((S, S), -np.inf, dtype=float), k=1)
    context = (_softmax(scores + causal_mask[None, :, :]) @ Vh).transpose(1, 0, 2).reshape(S, D)

    attn_out = np.zeros((S, D), dtype=float)
    for m, p in block_params.items():
        mask = modality_ids == m
        if not np.any(mask):
            continue
        attn_out[mask] = context[mask] @ np.asarray(p["w_o"], dtype=float)

    h = x + attn_out
    ffn_out = np.zeros((S, D), dtype=float)

    for m, p in block_params.items():
        mask = modality_ids == m
        if not np.any(mask):
            continue
        hm = _rmsnorm(h[mask], np.asarray(p["ffn_norm"], dtype=float), eps=eps)
        gate = _silu(hm @ np.asarray(p["w_gate"], dtype=float))
        up = hm @ np.asarray(p["w_up"], dtype=float)
        ffn_out[mask] = (gate * up) @ np.asarray(p["w_down"], dtype=float)

    return h + ffn_out
