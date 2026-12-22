---
name: mlc-kernel-cache-hashing
title: Kernel Cache Hashing
tags: ['mlc']
difficulty: Beginner
---

## Statement

### The problem

Compiling a GPU kernel takes anywhere from milliseconds to seconds. A framework that compiles the same kernel every time it is called would be unusably slow, so compilers keep a **kernel cache**: the compiled result is stored under a **key** built from everything that affects the output, and a later request with the same key reuses the stored kernel.

Implement the class `KernelCache`. The class and signatures are already in the editor.

- `KernelCache()`: an empty cache with the counters `hits = 0` and `misses = 0`.
- `key(source, options)`: a deterministic string key for a kernel: the SHA-256 hex digest of the text `source`, followed by a separator, followed by the options written as JSON with sorted keys. Concretely: `hashlib.sha256((source + "\0" + json.dumps(options, sort_keys=True)).encode()).hexdigest()`.
- `get_or_compile(source, options, compile_fn)`: if the key is in the cache, count a hit and return the stored kernel. Otherwise count a miss, call `compile_fn(source, options)` **once**, store the result and return it.

### Example

```python
cache = KernelCache()
compile_fn = lambda source, options: ("binary", source, options)
a = cache.get_or_compile("x+1", {"opt": 3, "arch": "sm80"}, compile_fn)   # miss: compiles
b = cache.get_or_compile("x+1", {"arch": "sm80", "opt": 3}, compile_fn)   # hit: same options, other order
a is b            # True
cache.hits, cache.misses   # (1, 1)
```

### Constraints

- `options` is a dict with string keys and JSON-friendly values (numbers, strings, booleans, lists). The order of the keys must not change the key.
- A different source **or** different option value must give a different key.
- `compile_fn` must not be called on a hit.

### Hints

<details>
<summary>Hint 1</summary>

`json.dumps(options, sort_keys=True)` turns equal dictionaries into the same text, whatever order they were built in.

</details>

<details>
<summary>Hint 2</summary>

Store the compiled kernels in a plain dict keyed by `key(...)`. Check `in` first so a stored value that is falsy (like `0` or `None`) still counts as a hit.

</details>

## Theory

### The simple version

A coat-check desk: you hand in a coat and get a ticket. Showing the same ticket gets the same coat back instead of buying a new one. The ticket number must depend on exactly what makes the coat different, and on nothing else.

### Key principles

- The key must include **everything that changes the compiled output**: the source (or the IR), shapes, data types, target architecture and compiler flags. Leave one out and a stale kernel is reused (a correctness bug).
- The key must **not** include things that do not change the output, such as dictionary order or variable names that do not matter, or the cache never hits.
- A cryptographic hash such as SHA-256 gives a fixed-length key with a negligible chance of two different kernels colliding.
- Hash **canonical** text: sorting the keys of the options removes accidental differences.
- Real systems (Triton, TVM, PyTorch Inductor, XLA) keep the cache on disk too, so a second program run skips compilation entirely.

## Explanation

`key` joins the source and the sorted-key JSON of the options with a `"\0"` byte (which cannot appear in the JSON text), so `("ab", {})` and `("a", ...)` cannot be confused, and hashes the result with SHA-256. `get_or_compile` computes the key, checks whether it is in the `_store` dictionary, and either returns the stored kernel after counting a hit, or counts a miss, calls `compile_fn` exactly once and stores what it returns.
