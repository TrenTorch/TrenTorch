def contiguous_strides(shape: tuple) -> tuple:
    """Row-major (C order) strides in elements: (2, 3, 4) -> (12, 4, 1)."""
    # TODO
    pass


def solve(shape: tuple, strides: tuple, offset: int, index: tuple) -> int:
    """
    Flat position of index: offset + sum(index[k] * strides[k]).
    Raise IndexError if a coordinate is outside 0 <= i < shape[k].
    """
    # TODO
    pass


def transpose(shape: tuple, strides: tuple, offset: int, perm: tuple):
    """New view (shape, strides, offset): new axis k is old axis perm[k]."""
    # TODO
    pass


def slice_axis(shape, strides, offset, axis, start, stop, step=1):
    """
    View of x[start:stop:step] along `axis`.
    The length becomes ceil((stop - start) / step), the stride is multiplied
    by step, and the offset moves by start * strides[axis].
    """
    # TODO
    pass
