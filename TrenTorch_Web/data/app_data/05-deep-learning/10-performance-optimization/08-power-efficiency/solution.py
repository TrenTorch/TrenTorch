def energy_joules(power_watts, seconds):
    return float(power_watts * seconds)


def inferences_per_joule(throughput, power_watts):
    return throughput / power_watts


def best_power_cap(options):
    if not options:
        raise ValueError("no options")
    return max(options, key=lambda o: (inferences_per_joule(o[1], o[0]), -o[0]))


def kwh_cost(joules, price_per_kwh):
    return joules / 3_600_000 * price_per_kwh
