def solve(n: int, m: int, tile_i: int, tile_j: int, order: str = "ij") -> list:
    """
    Cells (i, j) of an n x m array in the order a tiled loop nest visits them.

    Loops, outermost first: tile loop of the first axis in `order`,
    tile loop of the second axis, point loop of the first axis, point loop of
    the second axis. Edge tiles are cut at n and m. order is "ij" or "ji".
    """
    # TODO
    pass


def tile_count(n: int, m: int, tile_i: int, tile_j: int) -> int:
    """Number of tiles, counting partial tiles at the edges."""
    # TODO
    pass


def row_changes(visits: list) -> int:
    """How many consecutive visits are in different rows."""
    # TODO
    pass
