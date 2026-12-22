def solve(vectors: list):
    """
    Simulate a ring all-reduce over len(vectors) workers.

    vectors[r] is worker r's list of numbers; its length must be a multiple of
    n = len(vectors) (else raise ValueError). Split each into n chunks.

    Phase "reduce-scatter", steps s = 0..n-2: worker r sends chunk (r - s) % n
    to worker (r + 1) % n, who ADDS it. Phase "all-gather", steps s = 0..n-2:
    worker r sends chunk (r + 1 - s) % n to worker (r + 1) % n, who OVERWRITES.
    All workers send at the same time in a step.

    Returns:
        (result, log): result[r] is worker r's final vector (a list);
        log is a list of (phase, step, source, destination, chunk), ordered
        by phase, then step, then source.
    """
    # TODO
    pass
