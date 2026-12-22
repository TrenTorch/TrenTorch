import numpy as np


class ActivationObserver:
    """Measures the range of activations during calibration and quantizes to uint8."""

    def __init__(self, momentum=None):
        # TODO
        pass

    def observe(self, x: np.ndarray) -> None:
        """
        Update the range with a batch. First batch: (min, max).
        Later: momentum None -> widen to min/max of both;
        else old * momentum + new * (1 - momentum) for each end.
        """
        # TODO
        pass

    def qparams(self):
        """
        (scale, zero_point): include 0 in the range, scale = (hi - lo) / 255
        (1.0 if equal), zero_point = int(clip(rint(-lo / scale), 0, 255)).
        Raise RuntimeError if nothing was observed.
        """
        # TODO
        pass

    def quantize(self, x: np.ndarray) -> np.ndarray:
        """clip(rint(x / scale) + zero_point, 0, 255) as integers."""
        # TODO
        pass
