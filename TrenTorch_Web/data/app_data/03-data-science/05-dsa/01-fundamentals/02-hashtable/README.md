---
name: dsa-hashtable
title: 'Implement a Hash Table / HashMap'
tags: [dsa]
difficulty: Intermediate
---

## Statement

### The problem

Build your own key-value store, the way a dictionary works inside. It must resolve collisions by **chaining** (each bucket holds a list of the entries that landed in it) and must grow when it gets crowded, so that `put`, `get` and `remove` stay O(1) on average.

You may not use a Python `dict` or `set` to hold the data. Implement the class `HashTable`; the class and signatures are already in the editor.

### The layout your table must have

The tests look inside your table, so it must expose these attributes:

- `capacity`: the current number of buckets. A new table starts with `capacity` buckets, 8 by default (`HashTable()` or `HashTable(16)`).
- `buckets`: a list with exactly `capacity` lists. Each entry in a bucket is a two-item list `[key, value]`.
- The bucket for a key is `hash(key) % capacity`.
- `len(table)` is the number of stored keys.

### Methods

- `put(key, value)`: store the pair. If the key already exists, replace its value (the size does not change).
- `get(key, default=None)`: return the value for `key`, or `default` if it is missing. A key stored with the value `None` is still found.
- `remove(key)`: delete the key and return `True`, or return `False` if it was not there.
- `__len__`: the number of keys.

### Resizing

After a `put` that adds a **new** key, if `len(table) > 0.75 * capacity`, double `capacity` and move every entry into its new bucket. The table never shrinks.

### Examples

```python
t = HashTable()          # capacity 8
t.put("a", 1)
t.put("a", 2)            # replaces the value, still one key
t.get("a")               # 2
t.get("z", "none")       # "none"
t.remove("a")            # True
t.remove("a")            # False
```

With capacity 8, inserting a 7th distinct key makes `7 > 0.75 * 8 = 6`, so the capacity becomes 16.

### Constraints

- Keys are any hashable values (ints, strings, tuples, your own objects). Two keys are the same when `==` says so.
- Up to 100 000 operations.
- Different keys may share a hash value, so compare keys with `==` inside a bucket.

### Hints

<details>
<summary>Hint 1</summary>

`index = hash(key) % self.capacity` picks the bucket. Search that one bucket for an entry whose key equals the one you are looking for.

</details>

<details>
<summary>Hint 2</summary>

To resize, create a new `buckets` list of double the size and re-insert every old entry. The bucket index changes because `capacity` changed, so you cannot just copy the old lists.

</details>

## Theory

### The simple version

A hash function turns a key into a number, and the number picks a drawer (bucket) in a cabinet. Looking something up means opening one drawer instead of searching the whole cabinet. When two keys pick the same drawer, they share it and you check the few items inside.

### Key principles

- The hash function must be deterministic (same key, same number) and spread keys evenly.
- Chaining stores colliding entries in the same bucket. Open addressing instead probes for the next free slot; both are valid designs.
- The **load factor** is `size / capacity`. Chains stay short while it stays below a constant, so `put`, `get` and `remove` are O(1) on average.
- Doubling the capacity when the load factor passes a limit makes resizing cost O(1) amortised per insert: an expensive rebuild happens rarely.
- The worst case is O(n) when every key lands in one bucket, which is why the hash function matters.

### Where you use it

Dictionaries and sets in every language, caches, counting word frequencies, de-duplication, and grouping rows by key.

## Explanation

The solution stores `buckets` as a list of lists of `[key, value]` pairs. `_find` scans only the bucket at `hash(key) % capacity`, comparing keys with `==`. `put` updates in place when the key exists, otherwise appends and increases `size`; if the load factor then passes 0.75 it calls `_grow`, which builds a table of double the capacity and re-inserts every entry so each lands in its new bucket. `remove` deletes the pair from its bucket and decreases `size`.
