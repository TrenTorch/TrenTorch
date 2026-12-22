class SparseVector:
    """A vector that stores only its non-zero values."""

    def __init__(self, nums):
        self.data = {i: v for i, v in enumerate(nums) if v != 0}

    def dot(self, other):
        small, big = self.data, other.data
        if len(small) > len(big):
            small, big = big, small
        total = 0
        for i, v in small.items():
            w = big.get(i)
            if w is not None:
                total += v * w
        return total
