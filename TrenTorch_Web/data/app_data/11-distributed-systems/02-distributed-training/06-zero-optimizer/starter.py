def solve(num_params: int, stage: int, n_gpus: int) -> float:
    """
    Bytes of model state per GPU for a mixed-precision Adam model.

    Per parameter: 2 (fp16 params) + 2 (fp16 grads) + 12 (optimizer state).
    stage 0: nothing sharded; stage 1: optimizer state / n_gpus;
    stage 2: optimizer state and grads / n_gpus; stage 3: everything / n_gpus.
    Raise ValueError for a stage outside 0..3 or n_gpus < 1.
    """
    # TODO
    pass


def max_params(memory_bytes: int, stage: int, n_gpus: int) -> int:
    """
    The largest integer number of parameters whose state fits in
    memory_bytes per GPU. Use integer arithmetic only.
    """
    # TODO
    pass
