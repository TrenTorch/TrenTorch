import numpy as np


def _silu(z):
    # Numerically stable SiLU = z * sigmoid(z)
    sig = np.where(z >= 0, 1.0 / (1.0 + np.exp(-z)), np.exp(z) / (1.0 + np.exp(z)))
    return z * sig


def mot_grouped_swiglu(x, modality_ids, ffn_params):
    """
    Apply modality-specific SwiGLU FFN using sparse token grouping.

    Args:
        x: input tensor of shape (B, S, D)
        modality_ids: integer array of shape (B, S)
        ffn_params: dict mapping modality id m -> dict with:
            - 'w_gate': shape (D, D_ff)
            - 'w_up': shape (D, D_ff)
            - 'w_down': shape (D_ff, D)

    Returns:
        out: array of shape (B, S, D) after per-modality SwiGLU FFN
    """
    # TODO: Group tokens by modality_ids, evaluate SwiGLU_m per non-empty slice, and scatter back.
    pass
