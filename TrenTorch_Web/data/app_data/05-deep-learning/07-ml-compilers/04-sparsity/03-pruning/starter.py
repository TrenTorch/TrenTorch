import numpy as np


def sparsity_at(step: int, total_steps: int, final: float, initial: float = 0.0) -> float:
    """final + (initial - final) * (1 - t / T) ** 3, with step clamped to 0..total_steps."""
    # TODO
    pass


def solve(w: np.ndarray, final: float, steps: int):
    """
    Prune in `steps` rounds. In round t = 1..steps zero the k_t = int(sparsity_at(t, steps, final) * w.size + 1e-9)
    smallest-magnitude weights of the current array (stable order, ties by lower flat index).

    Returns:
        (pruned, zero_counts)
    """
    # TODO
    pass
