import numpy as np


class LossScaler:
    def __init__(self, scale=1024.0, growth_factor=2.0, backoff_factor=0.5, growth_interval=3):
        self.scale = scale
        self.growth_factor = growth_factor
        self.backoff_factor = backoff_factor
        self.growth_interval = growth_interval
        self._good_steps = 0

    def scale_loss(self, loss):
        return loss * self.scale

    def unscale(self, grads):
        return np.asarray(grads).astype(np.float32) / np.float32(self.scale)

    def update(self, grads):
        if not np.isfinite(grads).all():
            self.scale *= self.backoff_factor
            self._good_steps = 0
            return False
        self._good_steps += 1
        if self._good_steps == self.growth_interval:
            self.scale *= self.growth_factor
            self._good_steps = 0
        return True
