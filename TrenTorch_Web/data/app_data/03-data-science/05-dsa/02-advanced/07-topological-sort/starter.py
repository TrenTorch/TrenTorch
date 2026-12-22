def solve(n: int, edges: list[list[int]]) -> list[int]:
    """
    n: number of tasks, numbered 0..n-1
    edges: [a, b] means task a must come before task b

    Returns:
        A list containing every task once, in an order that respects all
        edges, or [] if the dependencies contain a cycle. Any valid order
        is accepted. Aim for O(n + E) time.
    """
    # TODO: see Theory (count in-degrees, start from the free tasks)
    pass
