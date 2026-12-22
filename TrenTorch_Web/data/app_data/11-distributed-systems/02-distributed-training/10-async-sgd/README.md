---
name: dist-asynchronous-sgd
title: Asynchronous SGD
tags: ['dist']
difficulty: Advanced
---

## Statement

### The problem

In **synchronous** SGD all workers wait for the slowest one before the weights change. **Asynchronous** SGD removes the wait: with a **parameter server** holding the weights, a worker reads the current weights, computes a gradient, and pushes it back **whenever it is done**. By then other workers may have changed the weights, so the gradient was computed on **stale** weights.

Implement `solve(w0, lr, grad_fn, events)`, which simulates a parameter server. `events` is a list of `(action, worker)` pairs processed in order:

- `("read", worker)`: the worker copies the **current** weights `w` and remembers them.
- `("push", worker)`: the worker computes `g = grad_fn(remembered weights)` and the server applies `w = w - lr * g` to the **current** weights. The **staleness** of this push is the number of pushes applied by other workers (or this one) since this worker's `read`.

A `push` uses up the worker's read: a second `push` without a new `read` raises `ValueError`, and so does a `push` from a worker that never read. An unknown action also raises `ValueError`.

Return `(w, staleness)`: the final weights, and the list of the staleness of every push in order.

### Example

For `f(w) = w ** 2`, the gradient is `grad_fn = lambda w: 2 * w`. With `w0 = 1.0` and `lr = 0.1`:

```python
events = [("read", "A"), ("read", "B"), ("push", "A"), ("push", "B")]
solve(1.0, 0.1, grad_fn, events)    # (0.6, [0, 1])
```

A reads `1.0` and pushes `g = 2.0`, so `w = 0.8`. B read `1.0` **before** that, so it also pushes `g = 2.0`, and `w = 0.6` (the synchronous result, reading the fresh `0.8`, would be `0.64`). B's push had staleness 1.

### Constraints

- Up to `10**5` events. `w` can be a float or a NumPy array.
- Do not change the caller's arrays: store copies where needed.

### Hints

<details>
<summary>Hint 1</summary>

Keep a dictionary from the worker to `(remembered weights, version at the read)`, and a counter `version` that goes up by one on every push. Staleness is `version_now - version_at_read`.

</details>

<details>
<summary>Hint 2</summary>

`w = w - lr * g` creates a new array, so older remembered weights are not changed. Do not use `w -= ...` on arrays.

</details>

## Theory

### The simple version

A group of people editing a shared number on a whiteboard. Each looks at it, goes away to work out an improvement, and comes back to write the change. If someone else wrote in between, the improvement was calculated from an old number.

### Key principles

- **No waiting** means better hardware use when workers run at different speeds, and it tolerates a slow or dead worker.
- The price is **staleness**: the gradient points the way for old weights, not the current ones. With large staleness or a large learning rate, training can become unstable or converge to a worse point.
- A common fix is to scale the step by the staleness (a smaller step for older gradients) or to limit it (**bounded staleness**: a worker is blocked if it is too far behind).
- With one worker the process is exactly sequential SGD; with all workers reading and pushing in turn it is synchronous.
- Modern large model training mostly uses synchronous data parallelism (fast all-reduce networks make the wait small), but asynchronous methods are still used with very slow or unreliable links, as in federated and volunteer training.

## Explanation

The solution keeps `w`, a `version` counter and a `snapshots` dictionary. On `read` it stores `(w, version)` for the worker (the array is never changed in place, so no copy is needed). On `push` it removes the worker's snapshot (raising `ValueError` if there is none), computes `g` from the old weights, updates `w = w - lr * g`, records `version - snapshot_version` as the staleness and increments the version.
