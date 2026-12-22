def solve(expr):
    """
    expr: a number, a variable name (str), or a tuple (op, left, right)
          with op in "+", "-", "*".

    Returns:
        The simplified expression: simplify both children first (bottom-up),
        then apply the first matching rule:
          number op number -> the computed number
          a + 0, 0 + a, a - 0, a * 1, 1 * a -> a
          a * 0, 0 * a, a - a -> 0
        Depth can reach 5000, so do not recurse.
    """
    # TODO
    pass
