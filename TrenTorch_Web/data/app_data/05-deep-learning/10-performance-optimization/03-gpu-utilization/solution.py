BIG = float("inf")


def _caps(limits, threads, regs_per_thread, shared_per_block):
    return {
        "threads": limits["max_threads"] // threads,
        "blocks": limits["max_blocks"],
        "registers": BIG if regs_per_thread == 0 else limits["registers"] // (regs_per_thread * threads),
        "shared": BIG if shared_per_block == 0 else limits["shared"] // shared_per_block,
    }


def blocks_per_sm(limits, threads, regs_per_thread, shared_per_block):
    return int(min(_caps(limits, threads, regs_per_thread, shared_per_block).values()))


def occupancy(limits, threads, regs_per_thread, shared_per_block):
    return blocks_per_sm(limits, threads, regs_per_thread, shared_per_block) * threads / limits["max_threads"]


def limiter(limits, threads, regs_per_thread, shared_per_block):
    caps = _caps(limits, threads, regs_per_thread, shared_per_block)
    return min(caps, key=caps.get)
