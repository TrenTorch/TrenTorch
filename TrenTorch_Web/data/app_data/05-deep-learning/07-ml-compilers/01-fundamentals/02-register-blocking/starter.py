def solve(mr: int, nr: int, num_registers: int) -> dict:
    """
    mr, nr: rows and columns of the register block of C
    num_registers: how many registers the kernel may use

    Returns:
        {"registers": mr*nr + mr + nr,
         "intensity": 2*mr*nr / (mr + nr),
         "fits": registers <= num_registers}
    """
    # TODO
    pass


def best_block(num_registers: int):
    """
    Returns:
        The (mr, nr) that fits in num_registers and has the highest
        intensity. Ties: fewer registers, then the smaller mr.
        None if even (1, 1) does not fit.
    """
    # TODO
    pass
