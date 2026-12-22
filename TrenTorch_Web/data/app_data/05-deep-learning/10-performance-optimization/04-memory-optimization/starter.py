def liveness(ops: list) -> dict:
    """name -> (index of the producing op, index of the last op that reads it or the producer if none)."""
    # TODO
    pass


def solve(ops: list, keep=()) -> int:
    """
    Peak memory in bytes. The output is allocated when the op starts (inputs still alive);
    a tensor is freed right after its last reader (or its producer if unread), unless in keep.
    Inputs never produced are external and cost nothing.
    """
    # TODO
    pass
