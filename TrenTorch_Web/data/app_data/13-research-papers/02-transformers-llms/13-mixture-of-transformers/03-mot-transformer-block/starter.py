import numpy as np


def mot_block_forward(x, modality_ids, block_params, num_heads, eps=1e-6):
    """
    Forward pass of a single pre-norm Mixture-of-Transformers layer.

    Args:
        x: array of shape (S, D)
        modality_ids: integer array of shape (S,)
        block_params: dict mapping modality id m -> weight dict containing
            'attn_norm', 'ffn_norm', 'w_q', 'w_k', 'w_v', 'w_o',
            'w_gate', 'w_up', 'w_down'
        num_heads: integer dividing D
        eps: numerical stability epsilon for RMSNorm

    Returns:
        out: array of shape (S, D)
    """
    # TODO: Implement MoT layer: per-modality RMSNorm -> decoupled global attn -> residual -> per-modality RMSNorm -> grouped SwiGLU -> residual.
    pass
