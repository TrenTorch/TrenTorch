def blocks_per_sm(limits: dict, threads: int, regs_per_thread: int, shared_per_block: int) -> int:
    """min(max_threads // threads, max_blocks, registers // (regs * threads), shared // shared_per_block)."""
    # TODO
    pass


def occupancy(limits: dict, threads: int, regs_per_thread: int, shared_per_block: int) -> float:
    """blocks_per_sm * threads / max_threads"""
    # TODO
    pass


def limiter(limits: dict, threads: int, regs_per_thread: int, shared_per_block: int) -> str:
    """'threads', 'blocks', 'registers' or 'shared': the smallest limit (ties: in that order)."""
    # TODO
    pass
