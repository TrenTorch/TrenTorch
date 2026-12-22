---
name: mlc-uop-graph-toposort
title: 'UOp Graph: Hash-Consing & Toposort'
tags: ['mlc']
difficulty: Intermediate
---

## Statement

### The problem

Many ML compilers (tinygrad, MLIR, XLA) represent a program as a graph of small operations called **UOps**. Two ideas keep this graph small and easy to optimise:

- **Hash-consing:** building the same node twice gives back the _same_ node, so equal sub-expressions are stored and compiled once.
- **Topological order:** to generate code, every node must come **after** the nodes it uses.

Implement the class `UOpGraph`. The class and signatures are already in the editor.

- `add(op, srcs=(), arg=None)`: add a node and return its integer id. Ids are `0, 1, 2, ...` in order of creation. A node is identified by `(op, tuple(srcs), arg)`: if an identical node exists, return its id and create nothing new. `srcs` is a sequence of ids of existing nodes.
- `node(i)`: return `(op, srcs, arg)` for id `i`, with `srcs` as a tuple.
- `__len__`: the number of distinct nodes.
- `toposort(root)`: return the ids of every node reachable from `root` (including `root`), each **once**, in an order where every node appears after all of its sources. Use a depth-first walk that visits a node's sources **from left to right** and appends the node after them (post-order). This makes the result unique.

### Example

```python
g = UOpGraph()
a = g.add("const", arg=1)            # 0
b = g.add("const", arg=2)            # 1
s = g.add("add", (a, b))             # 2
m = g.add("mul", (s, s))             # 3
g.add("const", arg=1)                # returns 0 again, no new node
len(g)                               # 4
g.toposort(m)                        # [0, 1, 2, 3]
```

Unreachable nodes are not included: `g.toposort(s)` is `[0, 1, 2]`.

### Constraints

- Up to 100 000 nodes. A graph can be a long chain, so plain recursion for `toposort` fails on deep graphs: use an explicit stack.
- `arg` can be `None`, a number or a string. Nodes that differ only in `arg` are different nodes.

### Hints

<details>
<summary>Hint 1</summary>

Keep a dictionary from the key `(op, tuple(srcs), arg)` to the id, and a list of the nodes. `add` checks the dictionary first.

</details>

<details>
<summary>Hint 2</summary>

For an iterative post-order walk, keep a stack of `(node, next_source_position)` pairs. Advance into the next unvisited source; when a node has no sources left, append it to the result and pop it.

</details>

## Theory

### The simple version

A shopping list for a big recipe. If three dishes all need "chopped onions", you chop once and reuse the bowl. Writing the steps in an order where each bowl is ready before it is used is the topological order.

### Key principles

- **Hash-consing** makes structurally equal sub-graphs share one node. This gives common-subexpression elimination for free, and equality of two sub-graphs becomes a single integer comparison.
- It works because nodes are **immutable**: a node's key never changes after it is created.
- A graph with no cycles (a DAG) always has a topological order. A depth-first post-order is one of them: a node is written only after all of its sources.
- Both the dictionary lookups and the walk take O(n) time in total.
- Optimisation passes (constant folding, fusion, scheduling) are written as rewrites on this graph, and then the code generator walks it in topological order.

## Explanation

The solution stores `_nodes` (a list of `(op, srcs, arg)`) and `_index` (a dict from that triple to the id). `add` converts `srcs` to a tuple, builds the key and either returns the existing id or appends a new node. `toposort` keeps a `visited` set and an explicit stack of `[node, position]` entries: it pushes each unvisited source in turn, and when a node has no unvisited sources left it appends the node to the result. Visiting sources left to right and appending after them gives the unique post-order described in the statement, with no recursion.
