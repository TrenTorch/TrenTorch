class GradAccumulator:
    """Adds up micro-batch gradients and releases their average every accum_steps calls."""

    def __init__(self, accum_steps: int):
        # TODO
        pass

    def backward(self, grad):
        """
        Add one micro-batch gradient (float or NumPy array).
        Return None until accum_steps gradients are in, then return their
        average and start over. Never change the caller's array.
        """
        # TODO
        pass

    @property
    def pending(self) -> int:
        """How many gradients are waiting in the buffer."""
        # TODO
        pass


def effective_batch(micro_batch: int, accum_steps: int, workers: int = 1) -> int:
    """The batch size one optimizer step sees."""
    # TODO
    pass
