def solve(s):
    """Longest palindromic substring, earliest start on ties."""
    if not s:
        return ""

    def expand(left, right):
        while left >= 0 and right < len(s) and s[left] == s[right]:
            left -= 1
            right += 1
        return left + 1, right - left - 1  # start, length

    best_start, best_len = 0, 1
    for i in range(len(s)):
        for start, length in (expand(i, i), expand(i, i + 1)):
            if length > best_len or (length == best_len and start < best_start):
                best_start, best_len = start, length
    return s[best_start:best_start + best_len]
