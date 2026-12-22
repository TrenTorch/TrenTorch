def groups_needed(costs: list, limit: int):
    """
    The smallest number of contiguous groups so that no group costs more than
    limit (fill each group from the left as far as it goes).
    Return None if a single layer costs more than limit.
    """
    # TODO
    pass


def solve(costs: list, devices: int) -> int:
    """
    The smallest possible value of the largest group cost when the layers
    are split into at most `devices` contiguous groups.
    """
    # TODO: binary search the answer between max(costs) and sum(costs)
    pass
