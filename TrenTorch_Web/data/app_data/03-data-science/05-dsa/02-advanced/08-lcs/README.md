---
name: dsa-lcs
title: 'Longest Common Subsequence'
tags: [dsa]
difficulty: Advanced
---

## Statement

### The problem

A **subsequence** of a string is what you get by deleting zero or more characters without changing the order of the rest. For example `"ace"` is a subsequence of `"abcde"`, but `"aec"` is not.

Given two strings `a` and `b`, return the **length** of their longest common subsequence. This is the idea behind `diff` and version control: the longer the shared subsequence, the more two texts have in common.

Implement `solve(a, b)`. The signature and docstring are already in the editor.

### Examples

`solve("abcde", "ace")` returns `3` (the subsequence `"ace"`).

`solve("abc", "abc")` returns `3`.

`solve("abc", "def")` returns `0`: nothing in common.

`solve("AGGTAB", "GXTXAYB")` returns `4` (the subsequence `"GTAB"`).

### Constraints

- `0 <= len(a), len(b) <= 2000`; either string may be empty (the answer is then `0`).
- Strings can contain any characters and case matters.
- Trying every subsequence of `a` takes O(2^n) time. Use dynamic programming: O(len(a) * len(b)) time.

### Hints

<details>
<summary>Hint 1</summary>

Look only at the last characters. If they are equal, they can both be used, and the answer is 1 plus the answer for the strings without them. If they differ, at least one of them is unused.

</details>

<details>
<summary>Hint 2</summary>

Let `dp[i][j]` be the answer for the first `i` characters of `a` and the first `j` of `b`. If `a[i-1] == b[j-1]` then `dp[i][j] = dp[i-1][j-1] + 1`, otherwise `max(dp[i-1][j], dp[i][j-1])`. You only ever need the previous row, so two rows are enough.

</details>

## Theory

### The simple version

Lay the two strings out side by side and draw lines between matching letters, without any two lines crossing. The most lines you can draw is the length of the longest common subsequence.

### Key principles

- The problem has **optimal substructure**: the answer for two prefixes depends only on answers for shorter prefixes.
- The same small questions come up again and again, so recursion without memory is exponential and a table (DP) makes it polynomial.
- The table has `(m + 1) x (n + 1)` cells; each is computed from three neighbours in O(1), so time is O(mn).
- Because row `i` only needs row `i - 1`, memory can drop from O(mn) to O(min(m, n)). To recover the subsequence itself (not just its length) keep the full table and walk back from the corner.
- Longest common **substring** (consecutive characters) is a different problem; only the `a[i-1] == b[j-1]` case carries over.
- Applications: `diff`, DNA sequence comparison, plagiarism detection, spell checkers.

## Explanation

The solution fills the table one row at a time and keeps only the previous row. For each character of `a` it builds a new row `cur` where `cur[j]` is `prev[j - 1] + 1` when `a[i - 1] == b[j - 1]`, and `max(prev[j], cur[j - 1])` otherwise. After the last row, the final cell `prev[len(b)]` is the length of the longest common subsequence. The second string is the shorter one so the rows stay small.
