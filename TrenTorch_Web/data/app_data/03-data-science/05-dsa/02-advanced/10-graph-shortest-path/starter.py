def solve(n: int, edges: list[list[int]], source: int) -> list[int]:
    """
    n: number of cities, numbered 0..n-1
    edges: one-way roads [u, v, w] from u to v of length w (w >= 0)
    source: the city to start from

    Returns:
        A list of n shortest distances from source. Use -1 for a city that
        cannot be reached. dist[source] is 0.
        Aim for O((n + E) log n) time.
    """
    # TODO: see Theory (a priority queue of the closest unfinished city)
    pass
