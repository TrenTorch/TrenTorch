from collections import OrderedDict


def solve(addresses, line_size, num_lines):
    cache = OrderedDict()
    misses = 0
    for address in addresses:
        line = address // line_size
        if line in cache:
            cache.move_to_end(line)
        else:
            misses += 1
            cache[line] = True
            if len(cache) > num_lines:
                cache.popitem(last=False)
    return misses


def matrix_addresses(rows, cols, order):
    if order == "row":
        return [r * cols + c for r in range(rows) for c in range(cols)]
    if order == "col":
        return [r * cols + c for c in range(cols) for r in range(rows)]
    raise ValueError("order must be 'row' or 'col'")
