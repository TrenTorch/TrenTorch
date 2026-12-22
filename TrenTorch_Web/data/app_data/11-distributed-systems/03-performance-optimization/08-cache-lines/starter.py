def solve(address: int, size: int, line_size: int = 64) -> int:
    """How many cache lines the bytes address .. address + size - 1 touch."""
    # TODO
    pass


def align_up(address: int, alignment: int) -> int:
    """The smallest multiple of alignment that is >= address."""
    # TODO
    pass


def shares_line(address_a: int, address_b: int, size: int, line_size: int = 64) -> bool:
    """True if two accesses of `size` bytes touch at least one common line."""
    # TODO
    pass
