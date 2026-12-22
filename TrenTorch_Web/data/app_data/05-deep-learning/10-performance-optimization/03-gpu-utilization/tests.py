from _load import load_solution

_module = load_solution(__file__)
blocks_per_sm = _module.blocks_per_sm
occupancy = _module.occupancy
limiter = _module.limiter

LIMITS = {"max_threads": 2048, "max_blocks": 32, "registers": 65536, "shared": 102400}


def test_statement_examples():
    assert blocks_per_sm(LIMITS, 256, 32, 0) == 8
    assert occupancy(LIMITS, 256, 32, 0) == 1.0
    assert occupancy(LIMITS, 256, 64, 0) == 0.5
    assert limiter(LIMITS, 256, 64, 0) == "registers"


def test_thread_limited():
    assert blocks_per_sm(LIMITS, 1024, 0, 0) == 2
    assert limiter(LIMITS, 1024, 0, 0) == "threads"
    assert occupancy(LIMITS, 1024, 0, 0) == 1.0


def test_block_count_limited_by_tiny_blocks():
    assert blocks_per_sm(LIMITS, 32, 0, 0) == 32
    assert limiter(LIMITS, 32, 0, 0) == "blocks"
    assert occupancy(LIMITS, 32, 0, 0) == 0.5


def test_shared_memory_limited():
    assert blocks_per_sm(LIMITS, 128, 0, 50000) == 2
    assert limiter(LIMITS, 128, 0, 50000) == "shared"
    assert occupancy(LIMITS, 128, 0, 50000) == 0.125


def test_register_limited_with_integer_division():
    assert blocks_per_sm(LIMITS, 256, 100, 0) == 2
    assert blocks_per_sm(LIMITS, 256, 255, 0) == 1


def test_a_kernel_that_does_not_fit():
    assert blocks_per_sm(LIMITS, 4096, 0, 0) == 0
    assert blocks_per_sm(LIMITS, 1024, 255, 0) == 0
    assert blocks_per_sm(LIMITS, 128, 0, 200000) == 0
    assert occupancy(LIMITS, 4096, 0, 0) == 0.0


def test_ties_go_to_the_first_resource_in_order():
    # threads: 2048 // 256 = 8, blocks: 8
    limits = {"max_threads": 2048, "max_blocks": 8, "registers": 10 ** 9, "shared": 10 ** 9}
    assert limiter(limits, 256, 0, 0) == "threads"
    # blocks 4, registers 4
    limits = {"max_threads": 2048, "max_blocks": 4, "registers": 4 * 256 * 32, "shared": 10 ** 9}
    assert limiter(limits, 256, 32, 0) == "blocks"
    # registers 4, shared 4
    limits = {"max_threads": 2048, "max_blocks": 32, "registers": 4 * 256 * 32, "shared": 4 * 1000}
    assert limiter(limits, 256, 32, 1000) == "registers"


def test_zero_requirements_are_unlimited_not_a_division_error():
    assert blocks_per_sm(LIMITS, 256, 0, 0) == 8


def test_more_registers_never_raise_occupancy():
    values = [occupancy(LIMITS, 256, r, 0) for r in (16, 32, 48, 64, 96, 128, 255)]
    assert values == sorted(values, reverse=True)


def test_return_types():
    assert isinstance(blocks_per_sm(LIMITS, 256, 32, 0), int)
    assert isinstance(occupancy(LIMITS, 256, 32, 0), float)
    assert isinstance(blocks_per_sm(LIMITS, 256, 0, 0), int)


def test_the_limiter_matches_the_smallest_cap():
    for threads in (32, 64, 128, 256, 512, 1024):
        for regs in (0, 16, 64, 200):
            for shared in (0, 8192, 40000):
                name = limiter(LIMITS, threads, regs, shared)
                blocks = blocks_per_sm(LIMITS, threads, regs, shared)
                caps = {
                    "threads": LIMITS["max_threads"] // threads,
                    "blocks": LIMITS["max_blocks"],
                    "registers": float("inf") if regs == 0 else LIMITS["registers"] // (regs * threads),
                    "shared": float("inf") if shared == 0 else LIMITS["shared"] // shared,
                }
                assert caps[name] == blocks
