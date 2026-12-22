import heapq


def solve(nums):
    """Median after each arrival, using a max-heap and a min-heap."""
    low = []   # max-heap of the smaller half (stored negated)
    high = []  # min-heap of the larger half
    medians = []
    for x in nums:
        heapq.heappush(low, -x)
        heapq.heappush(high, -heapq.heappop(low))
        if len(high) > len(low):
            heapq.heappush(low, -heapq.heappop(high))
        if len(low) > len(high):
            medians.append(-low[0])
        else:
            medians.append((-low[0] + high[0]) / 2)
    return medians
