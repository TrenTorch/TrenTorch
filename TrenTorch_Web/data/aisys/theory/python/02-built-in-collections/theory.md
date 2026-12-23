# Built-in Collections

Lists, tuples, dictionaries and sets hold many values in one object. They differ in three ways: whether they keep order, whether they can change, and how they find an item. Choosing the right one is most of the work in data code.

## Lists hold references

A list is a **mutable** sequence. It does not store the values themselves. It stores one reference per slot, and each reference points to an object elsewhere in memory. Assigning `b = a` gives two names for one list. Changing the list through either name changes it for both.

```python
a = [1, 2, 3]
b = a
b.append(4)
print(a)          # [1, 2, 3, 4]
```

`append`, `extend`, `remove`, `sort` and `clear` change the list in place and return `None`. `sorted(nums)` returns a new list and leaves the original alone.

Removing items inside a `for` loop over the same list skips items, because every later item moves one place left:

```python
nums = [1, 1, 2]
for n in nums:
    if n == 1:
        nums.remove(n)
print(nums)       # [1, 2], the second 1 was skipped
```

To filter safely, build the kept items in a new list and assign it back with slice assignment, `nums[:] = kept`. The caller's list object stays the same.

_Practice:_ [Indexing & Slicing](problem:python-lists-indexing-slicing)

_Practice:_ [Comprehensions](problem:python-lists-comprehensions)

## Copying: shallow and deep

`b = a.copy()`, `list(a)` and `a[:]` each build a new list object. The new list holds the **same** element references. The two lists are separate, but their elements are shared:

```python
grid = [[1, 2], [3]]
shallow = grid.copy()
shallow[0].append(99)
print(grid)       # [[1, 2, 99], [3]], the inner list is shared
```

`copy.deepcopy(x)` copies everything inside too, so nothing is shared. Use a shallow copy when the elements are immutable or sharing is intended. Use a deep copy when the copy will be changed on its own.

The same sharing explains a classic trap. `[[0, 0]] * 3` makes three references to one inner list. Setting `bad[0][0] = 5` changes all three rows. A comprehension evaluates its expression once per row and gives three separate lists:

```python
bad = [[0, 0]] * 3
bad[0][0] = 5
print(bad)        # [[5, 0], [5, 0], [5, 0]]

good = [[0, 0] for _ in range(3)]
good[0][0] = 5
print(good)       # [[5, 0], [0, 0], [0, 0]]
```

_Practice:_ [Copying & Nested Lists](problem:python-lists-copying-nesting)

_Practice:_ [Adding & Removing Elements](problem:python-lists-adding-removing)

## Sorting and searching lists

`x in lst` and `lst.index(x)` scan from the left, so they take time proportional to the length. `index` raises `ValueError` when the item is missing.

`sort` changes the list. `sorted` returns a new one. Both accept `key=`, a function called once per element. The result is ordered by the key values:

```python
words = ["pear", "fig", "apple", "kiwi"]
print(sorted(words, key=len))          # ['fig', 'pear', 'kiwi', 'apple']
print(sorted([-3, 1, -2], key=abs))    # [1, -2, -3]
```

Python sorts are **stable**. Items with equal keys keep their original order. `pear` comes before `kiwi` because it came first in the input. Stability lets you sort twice, first by the less important key, then by the main one.

_Practice:_ [Searching, Counting & Sorting](problem:python-lists-searching-sorting)

## Tuples are fixed

A tuple is an **immutable** sequence. The comma makes a tuple, not the parentheses. `(5,)` is a tuple and `(5)` is just the number 5.

A tuple cannot change its own slots. You build a modified tuple from pieces and rebind the name:

```python
t = (1, 2, 3)
t = t[:1] + (99,) + t[2:]
print(t)          # (1, 99, 3)
```

Immutability only covers the slots. A tuple holding a list can still have that list changed.

Unpacking splits a sequence into names. A starred name takes every leftover item as a list:

```python
first, *mid, last = (1, 2, 3, 4)
print(first, mid, last)     # 1 [2, 3] 4
```

Tuples are hashable when all their items are hashable. Equal tuples find the same dictionary entry, even when they are different objects. Coordinates such as `(row, col)` are common dictionary keys.

_Practice:_ [Immutability & Tuples vs Lists](problem:python-tuples-immutability)

_Practice:_ [Tuples as Dictionary Keys](problem:python-tuples-dict-keys)

_Practice:_ [Packing & Unpacking](problem:python-tuples-packing-unpacking)

## Dictionaries map keys to values

A dictionary stores entries of key and value. Lookup by key uses the key's `hash()`, so it takes about the same time whatever the size. Keys must be hashable. Lists and dicts cannot be keys, and `hash([1, 2])` raises `TypeError`.

Keys match by hash and equality, so `1`, `1.0` and `True` are one key. `d[key]` raises `KeyError` when the key is missing. `d.get(key, default)` never inserts. `d.setdefault(key, default)` inserts the default when the key is missing, which makes grouping short:

```python
counts = {}
for word in ["a", "b", "a"]:
    counts[word] = counts.get(word, 0) + 1
print(counts)                  # {'a': 2, 'b': 1}

groups = {}
for word in ["apple", "avocado", "banana"]:
    groups.setdefault(word[0], []).append(word)
print(groups)                  # {'a': ['apple', 'avocado'], 'b': ['banana']}
```

Iterating with `for key, value in d.items()` gives both halves of each entry. Adding or removing keys during that loop raises `RuntimeError`.

_Practice:_ [Key Lookup & Hashing](problem:python-dicts-key-lookup)

_Practice:_ [Iterating Views](problem:python-dicts-iterating-views)

_Practice:_ [Creating, Updating & Removing](problem:python-dicts-reading-updating)

_Practice:_ [Comprehensions & Nesting](problem:python-dicts-comprehensions-nesting)

## Sets keep unique items

A set stores unique, hashable elements with no order and no indexes. Membership is a hash lookup, so `x in s` stays fast for large sets. `{}` makes an empty dictionary, so use `set()` for an empty set.

Set operations give new sets. With $A = \{1, 2, 3\}$ and $B = \{3, 4, 5\}$:

| Operation       | Result          |
| --------------- | --------------- |
| $A \cup B$      | {1, 2, 3, 4, 5} |
| $A \cap B$      | {3}             |
| $A \setminus B$ | {1, 2}          |
| $A \triangle B$ | {1, 2, 4, 5}    |

```python
A = {1, 2, 3}
B = {3, 4, 5}
print(A | B, A & B, A - B, A ^ B)    # {1, 2, 3, 4, 5} {3} {1, 2} {1, 2, 4, 5}
print(A.issubset({1, 2, 3, 4}))      # True
```

`discard(x)` removes `x` if it is there. `remove(x)` raises `KeyError` when it is missing. Use `discard` when absence is fine and `remove` when absence is a bug.

Use a list when you need order or duplicates. Use a set when you need uniqueness or many membership tests. A common pattern uses both. The set tracks what was seen, and the list keeps the order of first appearance:

```python
values = [3, 1, 3, 2, 1]
seen = set()
out = []
for v in values:
    if v not in seen:
        seen.add(v)
        out.append(v)
print(out)                 # [3, 1, 2]
```

_Practice:_ [Set Operations](problem:python-sets-operations)

_Practice:_ [Comprehensions & Use Cases](problem:python-sets-comprehensions-use-cases)

_Practice:_ [Set Basics & Mutation](problem:python-sets-basics)

## Common mistakes

- **Writing `x = x.sort()` or `x = x.append(3)`.** Both methods return `None`. Call the method and keep the same list, or use `sorted(...)`.
- **Using `[[0] * 3] * 3` to make a grid.** Every row is the same list. Use a comprehension.
- **Changing a dict while looping over it.** Loop over `list(d)` when you need to delete entries.
- **Using `d.get(key)` to test whether a key exists.** It returns `None` both for a missing key and for a stored `None`. Use `key in d`.
- **Putting a list in a set or as a dict key.** Lists are not hashable. Convert to a tuple first.
- **Sorting by value with `sorted(d)`.** That sorts keys. Use `sorted(d.items(), key=...)` for values.

## Check yourself

1. After `b = a` and `b.append(4)`, what does `a` contain, and why?
2. What does `sorted(["pear", "fig", "apple", "kiwi"], key=len)` return, and what does stability guarantee about `pear` and `kiwi`?
3. What is the result of `[[0, 0]] * 3` after `bad[0][0] = 5`?
4. Why can `(1, 2)` be a dictionary key but `[1, 2]` cannot?
5. For $A = \{1, 2, 3\}$ and $B = \{3, 4, 5\}$, what is $A \triangle B$?
6. Why does `counts.get(word, 0) + 1` avoid a `KeyError` but still count correctly?

<details class="answers">
<summary>Show answers</summary>

1. `a` is `[1, 2, 3, 4]`. The name `b` refers to the same list object, so the change is visible through both names.
2. `['fig', 'pear', 'kiwi', 'apple']`. Stability keeps `pear` before `kiwi` because both have length 4 and `pear` came first in the input.
3. `[[5, 0], [5, 0], [5, 0]]`. All three slots refer to one inner list.
4. A tuple of hashable items is immutable, so its hash never changes. A list can change, so it has no stable hash and Python refuses it.
5. $\{1, 2, 4, 5\}$, the items in exactly one of the two sets.
6. `get` returns `0` for a missing word, so the first count is `1`. Each later occurrence adds one to the stored count.

</details>
