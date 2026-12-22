import numpy as np


def make_batches(data: np.ndarray, batch_size: int) -> list:
    """
    Consecutive batches of rows. Each batch must be a VIEW of data (no copy).
    The last batch may be smaller. Empty data gives [].
    """
    # TODO
    pass


def is_view_of(batch: np.ndarray, data: np.ndarray) -> bool:
    """True if batch shares memory with data."""
    # TODO
    pass


def bytes_copied_per_epoch(data: np.ndarray, batch_size: int, zero_copy: bool) -> int:
    """0 for a zero-copy loader, data.nbytes for one that copies every row once."""
    # TODO
    pass
