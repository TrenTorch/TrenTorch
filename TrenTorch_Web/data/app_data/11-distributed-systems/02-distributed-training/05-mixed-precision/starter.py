import numpy as np


def solve(master: np.ndarray, grads: np.ndarray, lr: float):
    """
    One mixed-precision SGD step.

    master: float32 weights, grads: float16 gradients (same shape).
    Compute master - lr * grads in float32.

    Returns:
        (new_master, half): new_master is float32, half is its float16 copy.
    """
    # TODO
    pass


def naive_fp16_step(weights: np.ndarray, grads: np.ndarray, lr: float) -> np.ndarray:
    """The same step with no master copy: float16 in, float16 out."""
    # TODO
    pass
