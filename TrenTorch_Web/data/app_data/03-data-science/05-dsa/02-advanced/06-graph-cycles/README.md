---
name: dsa-graph-cycles
title: 'Cycle Detection (Union-Find)'
tags: [dsa]
difficulty: Advanced
---

## Statement

### The problem

A network of `n` computers, numbered `0` to `n - 1`, is built by adding cables one at a time. A cable that joins two computers which were **already connected** (directly or through other cables) creates a loop. Given the list of undirected cables, say whether the network contains a **cycle**.

Implement `solve(n, edges)`. The signature and docstring are already in the editor.

### Examples

`solve(4, [[0, 1], [1, 2], [2, 3]])` returns `False`: a chain has no loop.

`solve(3, [[0, 1], [1, 2], [2, 0]])` returns `True`: the triangle closes a loop.

`solve(4, [[0, 1], [2, 3]])` returns `False`: two separate pieces, no loop in either.

`solve(2, [[0, 1], [1, 0]])` returns `True`: two cables between the same pair of computers form a loop of length 2.

### Constraints

- `1 <= n <= 100 000` and `0 <= len(edges) <= 200 000`.
- Each edge is `[a, b]` with `0 <= a, b < n`. The graph can be disconnected.
- A **self-loop** `[a, a]` counts as a cycle. Repeated edges count as a cycle.
- Aim for near O(E) time using union-find (disjoint sets).

### Hints

<details>
<summary>Hint 1</summary>

Give every computer a "group leader". Two computers are connected if and only if they have the same leader. A new cable between two computers with the same leader closes a loop.

</details>

<details>
<summary>Hint 2</summary>

`find(x)` follows parent pointers to the leader (compress the path as you go so later searches are fast). `union(a, b)` makes one leader point at the other. If `find(a) == find(b)` before the union, return `True` immediately.

</details>

## Theory

### The simple version

Each computer starts as its own club. Joining two computers merges their clubs. If you try to join two computers that already belong to the same club, the cable would be redundant: it closes a loop.

### Key principles

- **Union-find** supports two operations: `find` (which group is this in?) and `union` (merge two groups). With path compression and union by size, each operation takes almost constant time (inverse Ackermann).
- A graph with `n` nodes and `c` connected components is a forest (no cycle) exactly when it has `n - c` edges. Any extra edge makes a cycle.
- DFS can also find cycles, but needs to remember the parent to avoid reporting the edge it just came from, and recursion depth can be a problem on long chains. Union-find is iterative and handles edges as a stream.
- Kruskal's minimum spanning tree algorithm is this same idea: add the cheapest edges that do not close a cycle.

## Explanation

The solution keeps a `parent` array where every node starts as its own leader. `find` walks up to the root and compresses the path (halving each step), so the trees stay shallow. For each edge it finds both roots: equal roots mean the edge connects two nodes that are already connected, so a cycle exists and it returns `True` (this also covers self-loops and repeated edges). Otherwise it attaches the smaller tree under the larger one. If no edge closes a loop, the answer is `False`.
