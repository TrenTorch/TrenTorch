def visit_order(rows: int, cols: int) -> list:
    """
    Cells (i, j) in the order of the recursive halving.
    1x1: visit it. Else if rows >= cols split the rows (top gets rows // 2),
    otherwise split the columns (left gets cols // 2); first part, then second.
    Use an explicit stack.
    """
    # TODO
    pass


def solve(matrix: list) -> list:
    """The transpose of matrix, writing cells in the order of visit_order. [] for an empty matrix."""
    # TODO
    pass
