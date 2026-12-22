def solve(address, size, line_size=64):
    return (address + size - 1) // line_size - address // line_size + 1


def align_up(address, alignment):
    return -(-address // alignment) * alignment


def shares_line(address_a, address_b, size, line_size=64):
    first_a, last_a = address_a // line_size, (address_a + size - 1) // line_size
    first_b, last_b = address_b // line_size, (address_b + size - 1) // line_size
    return first_a <= last_b and first_b <= last_a
