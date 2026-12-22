---
name: dsa-topological-sort
title: 'Topological Sort (DAG)'
tags: [dsa]
difficulty: Advanced
---

## Statement

### The problem

A build has `n` tasks numbered `0` to `n - 1`. Some tasks must finish before others can start: the pair `[a, b]` means "task `a` must run before task `b`". Return an order in which all tasks can be run so that every rule is respected. If the rules contradict each other (a cycle), no such order exists.

Implement `solve(n, edges)`. The signature and docstring are already in the editor.

### Examples

`solve(4, [[0, 1], [0, 2], [1, 3], [2, 3]])` can return `[0, 1, 2, 3]` or `[0, 2, 1, 3]`. Either is accepted because several orders are valid.

`solve(3, [])` returns any permutation of `0, 1, 2`, since nothing constrains the order.

`solve(2, [[0, 1], [1, 0]])` returns `[]`: each task waits for the other.

### Constraints

- `1 <= n <= 100 000` and `0 <= len(edges) <= 200 000`.
- Each edge is `[a, b]` with `0 <= a, b < n`, meaning `a` comes before `b`.
- Return a list that contains every task exactly once, or `[]` if the graph has a cycle. A self-dependency `[a, a]` is a cycle.
- Any valid order is accepted. Aim for O(n + E) time.

### Hints

<details>
<summary>Hint 1</summary>

A task can run once all of its prerequisites are done. Count, for every task, how many prerequisites it still waits for (its in-degree).

</details>

<details>
<summary>Hint 2</summary>

Start with a queue of the tasks that have in-degree 0. Take one out, add it to the answer, and lower the in-degree of every task that depended on it, adding those that reach 0 to the queue. If the answer ends up shorter than `n`, some tasks are stuck in a cycle.

</details>

## Theory

### The simple version

Getting dressed: socks before shoes, trousers before belt. You can put on anything that has nothing left to wait for, and each item you put on may unlock others. If two things wait for each other, you will never finish.

### Key principles

- A topological order exists exactly when the directed graph has **no cycle** (it is a DAG).
- **Kahn's algorithm** repeatedly removes nodes with in-degree 0. It runs in O(n + E) time and detects cycles for free: leftover nodes are on or behind a cycle.
- A DFS-based version records nodes in reverse finishing order, but needs recursion or an explicit stack.
- There is usually more than one valid order; if you need a unique, predictable one (for example smallest number first) use a heap instead of a plain queue.
- Uses: build systems, task schedulers, course prerequisites, spreadsheet cell evaluation, package dependency resolution.

## Explanation

The solution builds adjacency lists and an `indegree` array. It starts a queue with every node of in-degree 0 and repeatedly pops a node, appends it to the result, and decrements the in-degree of each neighbour, queueing those that reach 0. If the result contains all `n` nodes it is a valid order. Otherwise the remaining nodes are part of or blocked by a cycle, and the function returns `[]`.
