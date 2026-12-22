---
name: dsa-kv-store
title: 'Key-Value Store (Consistent Hashing)'
tags: [dsa]
difficulty: Advanced
---

## Statement

### The problem

A distributed cache spreads its keys over several servers. The obvious rule `server = hash(key) % number_of_servers` has a serious flaw: when a server is added or removed, almost **every** key changes server, so almost the whole cache is lost at once.

**Consistent hashing** fixes this. Both servers and keys are hashed onto a circle (a "ring"). A key belongs to the first server found going clockwise from the key's position. Adding or removing a server then only moves the keys next to it.

Implement the class `ConsistentHashRing`. The class and signatures are already in the editor.

- `ConsistentHashRing(replicas=100)`: an empty ring. Each server is placed on the ring `replicas` times (virtual nodes) so that the load spreads evenly.
- `add_node(node)`: add a server (a string). Adding a server that is already there changes nothing.
- `remove_node(node)`: remove a server. Removing a server that is not there changes nothing.
- `get_node(key)`: return the server that owns `key` (a string), or `None` when the ring is empty.

### Rules the tests check

- **Stability when adding:** when a server is added, every key either keeps its server or moves to the **new** server. No key moves between two old servers.
- **Stability when removing:** when a server is removed, only the keys it owned move, and they move to some remaining server.
- **Exact owner:** with the hash and positions above, `get_node(key)` is exactly the server at the first position at or after `_hash(key)`, wrapping around at the top.
- **Same answer every time:** the same set of servers and the same key always give the same server, whatever order the servers were added in.
- **Balance:** with `replicas=100` and 4 servers, each server owns between 10% and 40% of 10 000 different keys.

### Example

```python
ring = ConsistentHashRing()
ring.get_node("user:1")       # None  (no servers yet)
ring.add_node("server-a")
ring.add_node("server-b")
ring.get_node("user:1")       # "server-a" or "server-b", the same every time
ring.remove_node("server-a")
ring.get_node("user:1")       # "server-b"
```

### Constraints

- Up to 100 servers and 100 000 lookups; keys and servers are non-empty strings.
- Use exactly this hash, which is already in the starter: `_hash(text) = int(hashlib.md5(text.encode()).hexdigest(), 16)`. Python's built-in `hash()` of a string changes between runs, so it cannot be used. The tests compute the expected owner with the same rule.
- A server `node` sits on the ring at the positions `_hash(f"{node}#{i}")` for `i` in `range(replicas)`. A key is placed at `_hash(key)` and belongs to the server at the first position that is **greater than or equal to** it, going upwards. Past the highest position it wraps around to the lowest one.
- `get_node` should take O(log n) time (a binary search on the sorted ring), not O(n).

### Hints

<details>
<summary>Hint 1</summary>

Keep a sorted list of the hash positions on the ring and a dictionary from position to server. A server with `replicas` virtual nodes occupies the positions `hash(f"{node}#{i}")` for `i` in `range(replicas)`.

</details>

<details>
<summary>Hint 2</summary>

To find the owner of a key, hash it and use `bisect` to find the first position that is greater than or equal to the key's hash. If you run off the end of the list, wrap around to the first position.

</details>

## Theory

### The simple version

A clock face with servers fixed at certain times. A key lands on some time and walks clockwise until it meets a server, which owns it. If a server leaves, only the keys that were walking to it keep walking to the next one. If a server joins, it only takes keys from the stretch just before it.

### Key principles

- With `hash % N`, changing `N` reshuffles about `(N - 1) / N` of all keys. With a ring, adding one server out of `N + 1` moves only about `1 / (N + 1)` of them.
- One point per server gives an uneven split (random arcs have very different lengths). Many **virtual nodes** per server average this out; 100 to 200 is common.
- Lookups are O(log V) with a binary search over the `V` virtual positions. Adding or removing a server is O(replicas log V) with a sorted list.
- Needs a hash with good spread, such as MD5, SHA-1 or MurmurHash.
- Used in distributed caches (memcached clients), databases such as Cassandra and DynamoDB, and load balancers.

## Explanation

The solution keeps `ring`, a sorted list of positions, and `owner`, a dictionary from position to server name. `add_node` hashes `"{node}#{i}"` for each replica and inserts the positions with `bisect.insort`; `remove_node` deletes them. `get_node` hashes the key, uses `bisect_left` to find the first position at or after it, and wraps to index 0 past the end. Because positions depend only on the server name, the result does not depend on the order servers were added, and adding a server can only claim keys that were previously walking to the next old server.
