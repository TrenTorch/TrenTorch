def solve(grads: list, sizes: list):
    """
    The full-batch gradient: sum(g_i * n_i) / sum(n_i).
    Gradients are floats or NumPy arrays of the same shape; return a new object.
    """
    # TODO
    pass


def scale_loss(loss: float, accum_steps: int) -> float:
    """loss / accum_steps"""
    # TODO
    pass


def optimizer_steps(micro_batches: int, accum_steps: int) -> int:
    """Number of optimizer steps in an epoch; a final shorter group still takes a step."""
    # TODO
    pass
