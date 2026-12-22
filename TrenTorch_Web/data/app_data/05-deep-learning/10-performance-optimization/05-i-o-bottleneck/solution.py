def _capacity(stages):
    return {name: rate * workers for name, (rate, workers) in stages.items()}


def throughput(stages):
    cap = _capacity(stages)
    return float(min(cap.values())) if cap else 0.0


def bottleneck(stages):
    cap = _capacity(stages)
    if not cap:
        raise ValueError("no stages")
    return min(cap, key=lambda n: (cap[n], n))


def utilization(stages):
    cap = _capacity(stages)
    if not cap:
        return {}
    t = min(cap.values())
    return {name: t / c for name, c in cap.items()}
