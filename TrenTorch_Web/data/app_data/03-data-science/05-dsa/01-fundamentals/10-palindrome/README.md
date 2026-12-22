---
name: dsa-palindrome
title: 'Longest Palindromic Substring'
tags: [dsa]
difficulty: Intermediate
---

## Statement

### The problem

A palindrome reads the same forwards and backwards, like `"racecar"` or `"noon"`. Given a string `s`, return its **longest palindromic substring**. A substring is a block of consecutive characters.

If several palindromic substrings have the longest length, return the one that starts **earliest** in `s`.

Implement `solve(s)`. The signature and docstring are already in the editor.

### Examples

`solve("babad")` returns `"bab"`. The substring `"aba"` is just as long, but `"bab"` starts earlier.

`solve("cbbd")` returns `"bb"`.

`solve("a")` returns `"a"`: a single character is a palindrome.

`solve("abcd")` returns `"a"`: no longer palindrome exists, and `"a"` starts first.

### Constraints

- `0 <= len(s) <= 3000`; the empty string returns `""`.
- `s` consists of any characters. Case matters: `"A"` and `"a"` are different.
- Checking every substring and testing each one is O(n³) and too slow. Aim for O(n²).

### Hints

<details>
<summary>Hint 1</summary>

Every palindrome has a centre. Instead of testing every substring, try every centre and grow outwards while the two characters on either side match.

</details>

<details>
<summary>Hint 2</summary>

There are two kinds of centre: a single character (odd length, like `"aba"`) and the gap between two characters (even length, like `"abba"`). Try both for each position, and only replace your best answer when the new palindrome is strictly longer, so ties keep the earliest start.

</details>

## Theory

### The simple version

Put your finger on a spot in the string and spread outwards in both directions as long as the letters match. The widest spread from that spot is the biggest palindrome centred there. Do this for every spot and keep the best.

### Key principles

- A string of length `n` has `2n - 1` possible centres: `n` characters and `n - 1` gaps.
- Expanding from a centre costs O(n) in the worst case, so the whole search is O(n²) time and O(1) extra space.
- Testing every substring for being a palindrome is O(n³), because there are O(n²) substrings and each test is O(n).
- Dynamic programming over `(start, end)` also works in O(n²) but uses O(n²) memory. Manacher's algorithm reaches O(n) but is rarely needed.
- Keeping only strictly longer results gives the "earliest start" tie-break for free when you sweep centres from left to right and keep the leftmost start for equal lengths.

## Explanation

The solution keeps the `(start, length)` of the best palindrome so far. For every index `i` it calls `expand(i, i)` for odd palindromes and `expand(i, i + 1)` for even ones. `expand` moves `left` down and `right` up while the characters are equal and returns the final start and length. A result replaces the best only if it is longer, or equally long but starts earlier, which keeps the earliest of equal-length palindromes. The answer is the slice `s[start:start + length]`.
