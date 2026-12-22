---
name: dsa-trie
title: 'Implement a Trie (Prefix Tree)'
tags: [dsa]
difficulty: Intermediate
---

## Statement

### The problem

A search box wants to answer two questions fast: "is this exact word in the dictionary?" and "does any word start with what the user has typed so far?". Build a **trie** (prefix tree) that answers both in time proportional to the length of the word, not to the number of words stored.

Implement the class `Trie` with these methods. The class and signatures are already in the editor.

- `insert(word)`: add `word` to the trie.
- `search(word)`: return `True` only if `word` was inserted as a complete word.
- `startsWith(prefix)`: return `True` if any inserted word begins with `prefix`.

### Examples

```python
t = Trie()
t.insert("apple")
t.search("apple")      # True
t.search("app")        # False  ("app" is only a prefix so far)
t.startsWith("app")    # True
t.insert("app")
t.search("app")        # True
```

### Constraints

- Words and prefixes contain only lowercase letters `a-z` and have length 1 to 2000.
- Up to 100 000 calls in total.
- Every operation must take O(m) time, where `m` is the length of the word or prefix.
- Each `Trie()` instance is independent: two tries must not share any state.

### Hints

<details>
<summary>Hint 1</summary>

Give every node a dictionary from a letter to the child node. The root stands for the empty prefix, and each step down the tree adds one letter.

</details>

<details>
<summary>Hint 2</summary>

A path from the root to a node spells a prefix, but that does not mean the prefix is a word. Mark the node where an inserted word ends, and let `search` check that mark while `startsWith` ignores it.

</details>

## Theory

### The simple version

Think of the index at the back of a book, but organised letter by letter. All words starting with "ap" share the same first two steps, so you store "ap" once. Looking up a word means walking one step per letter.

### Key principles

- Each node holds `children` (letter to node) and a flag `is_word`.
- `insert` walks down, creating missing children, then sets `is_word` on the last node.
- `search` walks down and also requires `is_word`. `startsWith` only requires that the walk does not fall off the tree.
- Cost is O(m) per operation, independent of how many words are stored. Space is O(total letters) in the worst case, and less when words share prefixes.
- A set of words answers `search` in O(m) too, but cannot answer `startsWith` without scanning every word.

## Explanation

The solution keeps a small `_Node` class with a `children` dict and an `is_word` flag. `_walk(text)` follows the letters of `text` from the root and returns the node it ends on, or `None` if some letter is missing. `search` returns `True` only when that node exists and `is_word` is set, while `startsWith` only needs the node to exist. Because the node is created per instance in `__init__`, two tries never share state.
