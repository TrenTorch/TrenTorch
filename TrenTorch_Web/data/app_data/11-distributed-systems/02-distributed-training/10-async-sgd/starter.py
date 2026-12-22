def solve(w0, lr: float, grad_fn, events: list):
    """
    Simulate asynchronous SGD with a parameter server.

    events: list of (action, worker).
      ("read", worker): the worker remembers the current weights.
      ("push", worker): g = grad_fn(remembered weights); w = w - lr * g on the
        CURRENT weights. Staleness = pushes applied since this worker's read.
        A push uses up the read. Raise ValueError for a push with no read
        and for an unknown action.

    Returns:
        (w, staleness): final weights and the staleness of every push, in order.
    """
    # TODO
    pass
