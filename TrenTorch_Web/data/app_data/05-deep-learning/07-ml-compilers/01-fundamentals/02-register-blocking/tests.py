from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
best_block = _module.best_block


def brute(num_registers):
    best = None
    for mr in range(1, 40):
        for nr in range(1, 40):
            regs = mr * nr + mr + nr
            if regs > num_registers:
                continue
            key = (2 * mr * nr / (mr + nr), -regs, -mr)
            if best is None or key > best[0]:
                best = (key, (mr, nr))
    return None if best is None else best[1]


def test_statement_examples():
    assert solve(4, 4, 32) == {"registers": 24, "intensity": 4.0, "fits": True}
    assert solve(8, 8, 32) == {"registers": 80, "intensity": 8.0, "fits": False}


def test_register_count_formula():
    assert solve(1, 1, 10)["registers"] == 3
    assert solve(6, 16, 100)["registers"] == 6 * 16 + 6 + 16
    assert solve(2, 7, 100)["registers"] == 2 * 7 + 2 + 7


def test_intensity_formula():
    assert solve(1, 1, 10)["intensity"] == 1.0
    assert abs(solve(2, 4, 100)["intensity"] - 16 / 6) < 1e-12
    assert solve(3, 3, 100)["intensity"] == 3.0


def test_fits_is_inclusive():
    assert solve(3, 3, 15)["fits"] is True
    assert solve(3, 3, 14)["fits"] is False


def test_symmetry():
    for a, b in [(2, 5), (4, 9), (1, 8)]:
        assert solve(a, b, 100) == solve(b, a, 100)


def test_best_block_examples():
    assert best_block(16) == (3, 3)
    assert best_block(3) == (1, 1)


def test_nothing_fits():
    assert best_block(2) is None
    assert best_block(1) is None


def test_best_block_prefers_a_square_block():
    for regs in (8, 15, 24, 35, 48, 80):
        mr, nr = best_block(regs)
        assert mr * nr + mr + nr <= regs
        assert abs(mr - nr) <= 1


def test_best_block_grows_with_the_budget():
    last = 0.0
    for regs in range(3, 120):
        mr, nr = best_block(regs)
        intensity = 2 * mr * nr / (mr + nr)
        assert intensity >= last
        last = intensity


def test_best_block_against_brute_force():
    for regs in range(1, 120):
        assert best_block(regs) == brute(regs), regs


def test_ties_pick_the_smaller_mr():
    # (a, b) and (b, a) are the same block turned around, so the smaller mr wins.
    for regs in range(3, 120):
        mr, nr = best_block(regs)
        assert mr <= nr, (regs, mr, nr)
