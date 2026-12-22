def solve(a, b):
    """Length of the longest common subsequence, using two rows of the DP table."""
    if len(b) > len(a):
        a, b = b, a  # keep the rows short
    prev = [0] * (len(b) + 1)
    for ch in a:
        cur = [0] * (len(b) + 1)
        for j in range(1, len(b) + 1):
            if ch == b[j - 1]:
                cur[j] = prev[j - 1] + 1
            else:
                cur[j] = max(prev[j], cur[j - 1])
        prev = cur
    return prev[len(b)]
