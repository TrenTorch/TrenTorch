---
name: inference-onnx-export
title: 'ONNX Model Export'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

**ONNX** is a file format that describes a model as a **graph**: a list of nodes, each with an operator, the names of the tensors it reads and the name of the tensor it writes, plus the names of the graph's inputs and outputs. Any framework or runtime that understands the format can run it. A runtime is strict: it refuses a graph that uses a tensor before it is defined, or that defines one name twice.

Take a program as a list of statements `[out, op, *args]` (as in the tensor IR questions).

Implement three functions. The signatures are already in the editor.

- `to_graph(program, inputs, outputs=None)` returns a dict
  `{"inputs": [...], "nodes": [{"op": op, "inputs": [args], "output": out}, ...], "outputs": [...]}`.
  The nodes keep the statement order. `outputs` defaults to `[out of the last statement]`. The returned lists are **new** lists.
- `validate(graph)` returns a list of error strings (an empty list means the graph is valid). Go through the nodes in order, keeping the set of defined names (starting with `graph["inputs"]`):
  - for each node input that is not defined yet: `f"node {i}: input {name!r} is not defined"`,
  - if the node's output is already defined: `f"node {i}: output {name!r} is already defined"` (`i` is the position of the node, starting at 0); otherwise it becomes defined,
  - after all nodes, for each graph output that is not defined: `f"output {name!r} is not defined"`.
- `sort_nodes(graph)` returns a **new graph** whose nodes are in a valid execution order (**topological order**). Repeatedly take the node that appears **first in the original list** among those whose inputs are all defined. Raise `ValueError` if some node can never run (a missing input or a cycle).

### Example

```python
program = [["h", "matmul", "x", "w"], ["y", "relu", "h"]]
g = to_graph(program, ["x", "w"])
# {"inputs": ["x", "w"], "nodes": [{"op": "matmul", "inputs": ["x", "w"], "output": "h"},
#                                   {"op": "relu", "inputs": ["h"], "output": "y"}], "outputs": ["y"]}
validate(g)                                  # []
validate({"inputs": ["x"], "nodes": [{"op": "relu", "inputs": ["z"], "output": "y"}], "outputs": ["y"]})
# ["node 0: input 'z' is not defined"]
```

### Constraints

- Up to 10 000 nodes. A node has 0 to 4 inputs.
- `sort_nodes` must not change the node dictionaries it is given.

### Hints

<details>
<summary>Hint 1</summary>

`sort_nodes` can be done in `O(n^2)` with a loop that rescans the remaining nodes, or in `O(n log n)` with a counter of missing inputs per node and a heap keyed by the original position.

</details>

<details>
<summary>Hint 2</summary>

A name may be an input of the graph **and** never produced by a node, so "defined" means "in the inputs, or produced by a node already placed".

</details>

## Theory

### The simple version

A recipe card that lists "ingredients" and numbered steps. The cook checks that each step only uses things already in the bowl, and that the finished dish is really produced.

### Key principles

- A model exported to ONNX is **framework-neutral**: the producer (PyTorch, TensorFlow) and the consumer (ONNX Runtime, TensorRT, a phone) only share the file.
- The graph must be a **DAG in topological order**: single assignment of every name, no use before definition, no cycles.
- Exporters trace or script a model, so dynamic control flow can be lost or frozen, and an op without an ONNX equivalent makes the export fail.
- Validation catches broken graphs early, before a runtime fails with a less clear message.
- The same checks are in `onnx.checker.check_model`.

## Explanation

`to_graph` copies the inputs, builds a node dictionary per statement and picks the outputs. `validate` keeps a set of defined names and checks every node in order, recording the messages in the required format. `sort_nodes` repeatedly selects the first remaining node whose inputs are all defined, using a heap of ready nodes ordered by their original position, and raises `ValueError` if nodes remain that can never become ready.
