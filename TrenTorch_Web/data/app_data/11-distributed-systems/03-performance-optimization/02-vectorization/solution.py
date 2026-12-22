def can_vectorize(write_offset, read_offsets, vl):
    for r in read_offsets:
        d = write_offset - r
        if 0 < d < vl:
            return False
    return True


def max_vector_width(write_offset, read_offsets):
    distances = [write_offset - r for r in read_offsets if write_offset - r > 0]
    return min(distances) if distances else None
