def fuse(ops: list):
    """
    Return a function f(x) that applies ops in order to one number.
    Ops: neg (-x), relu (max(x, 0)), square (x * x), inc (x + 1), half (x / 2).
    Raise ValueError for an unknown name. An empty list gives the identity.
    """
    # TODO
    pass


def solve(ops: list, values: list) -> list:
    """A new list: the fused function applied to every value, in one pass."""
    # TODO
    pass


def traffic_bytes(n: int, num_ops: int, itemsize: int, fused: bool) -> int:
    """
    Bytes moved for n elements. Unfused: every op reads and writes n elements.
    Fused: one read and one write. 0 if num_ops is 0.
    """
    # TODO
    pass
