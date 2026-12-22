def solve(nums, target):
    """Return [i, j], i < j, with nums[i] + nums[j] == target."""
    seen = {}
    for j, value in enumerate(nums):
        i = seen.get(target - value)
        if i is not None:
            return [i, j]
        seen[value] = j
    return []
