def can_vectorize(write_offset: int, read_offsets: list, vl: int) -> bool:
    """
    For the loop a[i + write_offset] = f(a[i + r] for r in read_offsets):
    True if running vl iterations at once (load all, compute, store all) gives
    the scalar result. A read has distance d = write_offset - r; it breaks the
    chunk when 0 < d < vl.
    """
    # TODO
    pass


def max_vector_width(write_offset: int, read_offsets: list):
    """
    The largest vl for which can_vectorize is True, or None if any width works
    (no read has a positive distance).
    """
    # TODO
    pass
