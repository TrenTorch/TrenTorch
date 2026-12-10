import numpy as np


def recurrent_loop_forward(h0, layers, w_gate, b_gate, t_max, eps=1e-6):
    """
    Execute weight-tied recurrent LoopLM iterations with sandwich RMSNorm and gating.

    Args:
        h0: array of shape (B, D)
        layers: list of layer weight dicts with 'norm_in', 'norm_out',
            'w_gate', 'w_up', 'w_down'
        w_gate: array of shape (D,)
        b_gate: float bias
        t_max: number of recurrent steps T_max >= 1
        eps: RMSNorm epsilon

    Returns:
        states: array of shape (B, t_max, D)
        lambdas: array of shape (B, t_max)
    """
    # TODO: Run t_max weight-tied iterations of the shared L layers and compute exit lambdas.
    pass
