def energy_joules(power_watts: float, seconds: float) -> float:
    """power_watts * seconds"""
    # TODO
    pass


def inferences_per_joule(throughput: float, power_watts: float) -> float:
    """throughput / power_watts"""
    # TODO
    pass


def best_power_cap(options: list):
    """The (power, throughput) pair with the highest inferences per joule (ties: lower power). ValueError if empty."""
    # TODO
    pass


def kwh_cost(joules: float, price_per_kwh: float) -> float:
    """joules / 3_600_000 * price_per_kwh"""
    # TODO
    pass
