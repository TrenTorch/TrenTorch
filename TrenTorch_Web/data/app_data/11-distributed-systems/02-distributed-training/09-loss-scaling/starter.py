import numpy as np


class LossScaler:
    """A dynamic loss scaler for float16 training."""

    def __init__(self, scale=1024.0, growth_factor=2.0, backoff_factor=0.5, growth_interval=3):
        # TODO: keep scale (public), the factors, the interval and a counter of good steps
        pass

    def scale_loss(self, loss):
        """loss * scale"""
        # TODO
        pass

    def unscale(self, grads: np.ndarray) -> np.ndarray:
        """grads / scale as float32 (convert first, then divide)."""
        # TODO
        pass

    def update(self, grads: np.ndarray) -> bool:
        """
        grads are the scaled gradients.
        inf or nan present: scale *= backoff_factor, counter = 0, return False.
        Otherwise: counter += 1; when counter == growth_interval,
        scale *= growth_factor and counter = 0. Return True.
        """
        # TODO
        pass
