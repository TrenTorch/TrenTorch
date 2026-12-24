# Basics and Strings

## Names and values

A **variable** is a name that refers to a value. You create one with `=`:

```python
age = 25
age = age + 1      # reads 25, adds 1, stores 26 under the same name
age += 1           # the same update, written as a shorthand
```

Assigning again only changes what the name points to. Reassignment does not edit the old value. Names are case-sensitive, cannot start with a digit, and cannot be a reserved word such as `if` or `return`. By convention they are lowercase words joined by underscores, such as `total_score`.

A function is a named, reusable block of code. `def` creates it, the parameters are its inputs, and `return` sends a value back. A function that never reaches a `return` gives back `None`, so `print` and `return` are different things.

_Practice:_ [Variables](problem:python-what-a-variable-is)

_Practice:_ [Functions](problem:python-what-a-function-is)

## Deciding with if and truthiness

An `if / elif / else` chain runs exactly one branch. Python checks the conditions from top to bottom and stops at the first one that is `True`. Later conditions are never evaluated.

```python
def classify(x):
    if x > 10:
        return "big"
    elif x > 5:
        return "medium"
    else:
        return "small"

print(classify(12), classify(7), classify(1))   # big medium small
```

Separate `if` statements in a row each run on their own. The chain and the separate `if`s give different answers for the same number.

Conditions do not have to be comparisons. Every value has a truth value. These are false: `False`, `None`, zero of any numeric type, and the empty versions of strings, lists, tuples, dicts and sets. Everything else is true, including the string `"0"`.

```python
print(bool([]), bool([0]), bool(""), bool("0"))   # False True False True
```

`[0]` is true because the list is not empty. Truthiness only checks emptiness and zero-ness of the object itself, never the content.

_Practice:_ [Control Statements](problem:python-if-elif-else)

_Practice:_ [Truthy & Falsy Values](problem:python-truthy-falsy)

## Looping with while and for

A `while` loop checks its condition before every pass, including the first. A `for` loop takes items from an iterable one at a time and stops by itself when the items run out.

`break` leaves the loop at once. `continue` skips the rest of the current pass. A loop's `else` block runs only when the loop finished without a `break`, which makes it useful for search loops.

```python
def find_first_negative(values):
    for index, value in enumerate(values):
        if value < 0:
            break
    else:
        return None           # the loop never hit break
    return index

print(find_first_negative([3, 5, -2, 4]))   # 2
print(find_first_negative([1, 2]))          # None
```

_Practice:_ [Looping Statements](problem:python-looping-statements)

## Slicing a string

A string is an ordered sequence of characters. Positions start at `0`, and negative positions count from the end. `s[start:stop:step]` takes characters from `start` up to, but not including, `stop`.

```python
s = "python"
print(s[1:4], s[:3], s[3:], s[-3:])   # yth pyt hon hon
print(s[::2], s[::-1])                 # pto nohtyp
print("abc"[1:100])                    # bc
```

Slices never raise an error for out-of-range bounds. They are clamped. A single index such as `s[10]` does raise `IndexError`. A slice always makes a new string, and the original stays the same.

A string is **immutable**. `s[0] = "J"` raises `TypeError`. Every method that looks like it changes a string returns a new one. Joining pieces with `+=` in a loop has a cost. Building a string of $n$ pieces of length $p$ one at a time writes this many characters in total:

$$\sum_{k=1}^{n} k \cdot p = p \cdot \frac{n(n+1)}{2}$$

With $p = 1$, ten pieces write 55 characters and one hundred pieces write 5,050 characters. That is about 92 times the work for ten times the pieces. Use `"".join(pieces)` for many pieces. It copies each piece once.

_Practice:_ [Indexing & Slicing](problem:python-strings-indexing-slicing)

_Practice:_ [Immutability & Concatenation](problem:python-strings-immutability)

## Text methods that return new strings

Case methods return a new string. The results are easy to misread:

| Call                    | Result      |
| ----------------------- | ----------- |
| `"pyTHON".capitalize()` | `"Python"`  |
| `"they're".title()`     | `"They'Re"` |
| `"ß".casefold()`        | `"ss"`      |

`capitalize` lowercases everything after the first letter. `title` starts a new word after an apostrophe. To compare text without regard to case, apply `casefold()` to both sides.

`find` returns `-1` when the text is absent. `-1` is also a valid negative index, so `s[s.find("x")]` silently reads the last character. Test for `-1` first, or use `in` when you only need presence. `count` does not count overlapping matches. `"banana".count("ana")` is `1`.

`strip` does not remove a prefix or suffix. Its argument is a **set of characters**:

```python
print("xxhixx".strip("x"))           # hi
print("abcabxyz".lstrip("abc"))      # xyz, removes a, b, c, a, b one by one
print("abcabxyz".removeprefix("abc"))  # abxyz, removes the prefix once
```

`split()` with no argument splits on runs of whitespace and drops empty pieces. `split(",")` keeps empty pieces, so `"a,,b,".split(",")` gives `['a', '', 'b', '']`. `replace(old, new, count)` changes at most `count` matches from the left.

f-strings insert values into text and apply formats. `f"{3.14159:.2f}"` gives `3.14`, `f"{1234567:,}"` gives `1,234,567`, and `f"{0.256:.1%}"` gives `25.6%`. `f"{'Ada'!r}"` shows the quotes.

_Practice:_ [Case, Search & Cleanup](problem:python-strings-searching-cleanup)

_Practice:_ [Splitting & Joining](problem:python-strings-splitting-joining)

_Practice:_ [String Formatting](problem:python-strings-formatting)

_Practice:_ [Comparison & Bytes](problem:python-strings-comparison-bytes)

## Text as bytes

Text is a sequence of characters. Disks and networks carry **bytes**, which are integers from 0 to 255. An **encoding** maps characters to bytes, and decoding reverses it.

```python
data = "café".encode("utf-8")
print(data)                       # b'caf\xc3\xa9'
print(len("café"), len(data))     # 4 5
```

UTF-8 uses one byte for ASCII characters, two for `é`, three for `日` and four for the rarest characters. So `len(text)` counts characters, while `len(text.encode("utf-8"))` counts bytes. They match only for pure ASCII text.

Encoding with the wrong codec can fail. `"café".encode("ascii")` raises `UnicodeEncodeError`. Passing `errors="ignore"` drops the bad characters silently, so `"café".encode("ascii", errors="ignore")` gives `b'caf'`. Choose the error mode on purpose, because silent drops hide data loss.

Byte-level tokenizers for language models start from this same step. The text is encoded to UTF-8, and each byte value becomes the first basic token.

## Common mistakes

- **Expecting `s.upper()` to change `s`.** It returns a new string. Write `s = s.upper()`.
- **Using `strip("abc")` to remove a prefix.** It removes any of those characters from the end. Use `removeprefix("abc")` for a whole prefix.
- **Testing `find(...)` results as indexes.** `-1` means not found, and it is a valid index. Compare with `-1` first.
- **Comparing numbers stored as text.** `"10" < "9"` is `True`, because strings compare character by character. Convert with `int()` first.
- **Using `len()` to size a buffer for text.** It counts characters. Measure `len(text.encode("utf-8"))` for bytes.
- **Building long strings with `+=` in a loop.** Use `"".join(pieces)` instead.

## Check yourself

1. What does `"x,,y,".split(",")` return, and why?
2. Why is `"0"` truthy, and what does that imply for reading a config value?
3. What are `s[::-1]` and `s[10:20]` for `s = "python"`?
4. `"café".encode("utf-8")` has how many bytes, and how many characters does `"café"` have?
5. Why does `"abcabxyz".lstrip("abc")` return `"xyz"` and not `"abxyz"`?
6. In `find_first_negative`, when does the `else` block run?

<details class="answers">
<summary>Show answers</summary>

1. `['x', '', 'y', '']`. With an explicit separator, `split` keeps an empty piece between adjacent separators and after a trailing one.
2. A non-empty string is truthy, whatever its content. A config value of `"0"` is therefore true, so a check like `if value:` will treat it as on. Convert with `int()` and compare the number.
3. `s[::-1]` is `"nohtyp"`. `s[10:20]` is `""`, because the slice is clamped to an empty range and no error is raised.
4. 5 bytes, because `é` takes two bytes in UTF-8. The string has 4 characters.
5. `lstrip` treats `"abc"` as a set of characters and removes `a`, `b`, `c`, `a`, `b` one at a time. It stops at `x`, which is not in the set.
6. Only when the loop ends without `break`, here when no negative value is found.

</details>
