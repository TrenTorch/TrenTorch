import numpy as np


def make_batches(data, batch_size):
    return [data[i:i + batch_size] for i in range(0, len(data), batch_size)]


def is_view_of(batch, data):
    return bool(np.shares_memory(batch, data))


def bytes_copied_per_epoch(data, batch_size, zero_copy):
    return 0 if zero_copy else int(data.nbytes)
