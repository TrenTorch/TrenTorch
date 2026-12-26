import numpy as np


def mot_decoupled_global_attention(x, modality_ids, attn_params, num_heads):
    """
    Compute MoT modality-decoupled projections with global causal multi-head attention.

    Args:
        x: array of shape (S, D)
        modality_ids: integer array of shape (S,)
        attn_params: dict mapping modality id m -> dict with keys
            'w_q', 'w_k', 'w_v', 'w_o', each of shape (D, D)
        num_heads: integer dividing D

    Returns:
        out: array of shape (S, D)
    """
    # TODO: Project Q/K/V per modality, run global causal MHA, project output per modality.
    pass
