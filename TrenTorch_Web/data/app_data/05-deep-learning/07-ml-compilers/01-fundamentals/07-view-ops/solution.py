def contiguous_strides(shape):
    strides = []
    running = 1
    for n in reversed(shape):
        strides.append(running)
        running *= n
    return tuple(reversed(strides))


def solve(shape, strides, offset, index):
    position = offset
    for i, n, s in zip(index, shape, strides):
        if not 0 <= i < n:
            raise IndexError(f"index {i} is out of range for an axis of size {n}")
        position += i * s
    return position


def transpose(shape, strides, offset, perm):
    return tuple(shape[p] for p in perm), tuple(strides[p] for p in perm), offset


def slice_axis(shape, strides, offset, axis, start, stop, step=1):
    new_shape = list(shape)
    new_strides = list(strides)
    new_shape[axis] = (stop - start + step - 1) // step
    new_strides[axis] = strides[axis] * step
    return tuple(new_shape), tuple(new_strides), offset + start * strides[axis]
