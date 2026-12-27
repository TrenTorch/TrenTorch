import numpy as np


def _silu(z):
    sig = np.where(z >= 0, 1.0 / (1.0 + np.exp(-z)), np.exp(z) / (1.0 + np.exp(z)))
    return z * sig


def mot_grouped_swiglu(x, modality_ids, ffn_params):
    x = np.asarray(x, dtype=float)
    modality_ids = np.asarray(modality_ids)
    B, S, D = x.shape

    flat_x = x.reshape(B * S, D)
    flat_ids = modality_ids.reshape(B * S)
    out = np.zeros((B * S, D), dtype=float)

    for m, weights in ffn_params.items():
        mask = flat_ids == m
        if not np.any(mask):
            continue
        x_m = flat_x[mask]
        gate = _silu(x_m @ np.asarray(weights["w_gate"], dtype=float))
        up = x_m @ np.asarray(weights["w_up"], dtype=float)
        out[mask] = (gate * up) @ np.asarray(weights["w_down"], dtype=float)

    return out.reshape(B, S, D)
