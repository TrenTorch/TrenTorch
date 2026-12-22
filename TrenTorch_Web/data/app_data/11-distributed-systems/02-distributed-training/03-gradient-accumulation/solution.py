class GradAccumulator:
    def __init__(self, accum_steps):
        if accum_steps < 1:
            raise ValueError("accum_steps must be at least 1")
        self.accum_steps = accum_steps
        self._total = None
        self._count = 0

    def backward(self, grad):
        self._total = grad if self._total is None else self._total + grad
        self._count += 1
        if self._count < self.accum_steps:
            return None
        average = self._total / self.accum_steps
        self._total = None
        self._count = 0
        return average

    @property
    def pending(self):
        return self._count


def effective_batch(micro_batch, accum_steps, workers=1):
    return micro_batch * accum_steps * workers
