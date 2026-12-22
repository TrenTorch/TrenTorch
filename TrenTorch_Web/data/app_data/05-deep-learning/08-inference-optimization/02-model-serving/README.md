---
name: inference-model-serving
title: 'Model Serving Architecture'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

A model is served by several identical **servers** (replicas). A **load balancer** decides which server handles each request. Every server handles its requests **one at a time**, in the order assigned. A request that arrives while its server is busy waits.

Implement two functions. The signatures are already in the editor. `requests` is a list of `(arrival, duration)` pairs, **sorted by arrival**, and servers are numbered `0 .. servers - 1`.

- `solve(requests, servers, policy)` assigns the requests **in order** and returns `(assignments, finishes)`: for every request, the server it ran on and the time it finished.
  - `"round_robin"`: request `i` goes to server `i % servers`.
  - `"least_loaded"`: the request goes to the server that becomes **free first** (the smallest free time); on a tie the **lowest** server number.
  - Any other policy raises `ValueError`.
  - On the chosen server the request **starts** at `max(arrival, server_free_time)` and finishes `duration` later; that finish time is the server's new free time.
- `mean_latency(requests, finishes)` returns the average of `finish - arrival`. For no requests return `0.0`.

### Example

Three requests that arrive at once, durations `10, 1, 1`, with 2 servers and a following request:

```python
requests = [(0, 10), (0, 1), (0, 1), (1, 1)]
solve(requests, 2, "round_robin")    # ([0, 1, 0, 1], [10, 1, 11, 2])
solve(requests, 2, "least_loaded")   # ([0, 1, 1, 1], [10, 1, 2, 3])
```

Round robin sends the third request to the busy server 0 behind the long one. Least loaded sees that server 1 is free sooner and uses it.

### Constraints

- Up to `10**5` requests, `1 <= servers <= 1000`. Durations are non-negative.
- Aim for `O(n log servers)` for `least_loaded` (a heap), not `O(n * servers)`.

### Hints

<details>
<summary>Hint 1</summary>

Keep `free = [0.0] * servers`. For `round_robin` the server is fixed by `i`; for `least_loaded` it is `min(range(servers), key=lambda s: (free[s], s))`.

</details>

<details>
<summary>Hint 2</summary>

A heap of `(free_time, server)` tuples gives the least-loaded server in `O(log servers)`; Python compares the tuples so the lowest number wins ties.

</details>

## Theory

### The simple version

A supermarket with several tills. Sending customers to tills in turn is simple but ignores that one customer has a full trolley. Sending each to the till that frees up first keeps the queues short.

### Key principles

- **Round robin** needs no information about the servers. It works well when requests cost about the same and fails when they vary a lot.
- **Least loaded** (or "join the shortest queue") adapts to uneven requests and slow servers but needs the load of every server.
- Real balancers use cheaper approximations, such as the **power of two choices**: pick two servers at random and use the less loaded one, which gets nearly all of the benefit.
- For ML serving the cost of a request varies a lot (prompt length, output length), so load-aware routing matters more than for ordinary web traffic.
- Autoscaling adds servers when the queue grows; the policy decides how well the existing ones are used first.

## Explanation

`solve` keeps the free time of every server. For each request it picks the server by the policy, computes `start = max(arrival, free[server])`, and sets `free[server] = finish = start + duration`. `least_loaded` uses a heap of `(free_time, server)` so the choice is quick, and updating the chosen server means pushing its new free time. `mean_latency` averages the response time.
