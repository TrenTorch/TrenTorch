def solve(mr, nr, num_registers):
    """Registers, arithmetic intensity and whether the block fits."""
    registers = mr * nr + mr + nr
    return {
        "registers": registers,
        "intensity": 2 * mr * nr / (mr + nr),
        "fits": registers <= num_registers,
    }


def best_block(num_registers):
    """The fitting (mr, nr) with the highest intensity."""
    best = None
    best_key = None
    for mr in range(1, num_registers):
        for nr in range(1, num_registers):
            registers = mr * nr + mr + nr
            if registers > num_registers:
                break
            key = (2 * mr * nr / (mr + nr), -registers, -mr)
            if best_key is None or key > best_key:
                best_key, best = key, (mr, nr)
    return best
