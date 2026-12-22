def visit_order(rows, cols):
    order = []
    stack = [(0, 0, rows, cols)]
    while stack:
        r0, c0, h, w = stack.pop()
        if h == 1 and w == 1:
            order.append((r0, c0))
        elif h >= w:
            top = h // 2
            stack.append((r0 + top, c0, h - top, w))
            stack.append((r0, c0, top, w))
        else:
            left = w // 2
            stack.append((r0, c0 + left, h, w - left))
            stack.append((r0, c0, h, left))
    return order


def solve(matrix):
    if not matrix:
        return []
    rows, cols = len(matrix), len(matrix[0])
    result = [[None] * rows for _ in range(cols)]
    for i, j in visit_order(rows, cols):
        result[j][i] = matrix[i][j]
    return result
