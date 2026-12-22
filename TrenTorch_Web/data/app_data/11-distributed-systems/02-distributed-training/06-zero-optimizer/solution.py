def _numerator(stage, n_gpus):
    """Bytes per parameter, times n_gpus."""
    if stage not in (0, 1, 2, 3) or n_gpus < 1:
        raise ValueError("stage must be 0..3 and n_gpus at least 1")
    return (16 * n_gpus, 4 * n_gpus + 12, 2 * n_gpus + 14, 16)[stage]


def solve(num_params, stage, n_gpus):
    return num_params * _numerator(stage, n_gpus) / n_gpus


def max_params(memory_bytes, stage, n_gpus):
    return memory_bytes * n_gpus // _numerator(stage, n_gpus)
