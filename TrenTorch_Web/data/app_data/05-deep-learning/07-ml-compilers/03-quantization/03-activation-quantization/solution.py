import numpy as np


class ActivationObserver:
    def __init__(self, momentum=None):
        self.momentum = momentum
        self.lo = None
        self.hi = None

    def observe(self, x):
        lo, hi = float(np.min(x)), float(np.max(x))
        if self.lo is None:
            self.lo, self.hi = lo, hi
        elif self.momentum is None:
            self.lo, self.hi = min(self.lo, lo), max(self.hi, hi)
        else:
            m = self.momentum
            self.lo = self.lo * m + lo * (1 - m)
            self.hi = self.hi * m + hi * (1 - m)

    def qparams(self):
        if self.lo is None:
            raise RuntimeError("observe at least one batch first")
        lo, hi = min(self.lo, 0.0), max(self.hi, 0.0)
        scale = (hi - lo) / 255 if hi > lo else 1.0
        zero_point = int(np.clip(np.rint(-lo / scale), 0, 255))
        return scale, zero_point

    def quantize(self, x):
        scale, zero_point = self.qparams()
        return np.clip(np.rint(x / scale) + zero_point, 0, 255).astype(np.int64)
