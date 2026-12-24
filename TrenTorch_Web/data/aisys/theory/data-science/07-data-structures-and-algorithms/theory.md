# Data Structures and Algorithms

Each data structure makes some questions cheap and others expensive. This chapter covers the structures behind this section's questions. Costs use $n$ for the number of items.

## Lookups and the store-what-you-saw pattern

A **hash table** turns a key into a bucket index. A lookup reads one bucket, so `put`, `get` and `remove` are $O(1)$ on average. Collisions share a bucket in a **chain**. The **load factor** is size divided by capacity. When it passes a limit, the table doubles, and the rebuild cost averages out to $O(1)$ per insert. The worst case is $O(n)$, when every key lands in one bucket, which is why the hash function matters.

A **trie** stores words letter by letter. Each node has children and a flag marking the end of a word. Lookups and prefix checks cost $O(m)$ for a word of length $m$, whatever the number of words stored.

Many problems reduce to one pattern: remember what you have passed. Two Sum finds the partner of each number in a hash map, in one pass and $O(n)$ time. Look up the complement before inserting the current value, so an element is never paired with itself.

_Practice:_ [Implement a Trie (Prefix Tree)](problem:dsa-trie) · [Implement a Hash Table / HashMap](problem:dsa-hashtable) · [Two Sum](problem:dsa-two-sum)

## Sorted data, heaps and sweeps

**Binary search** halves the range at each step. For $n$ sorted items it needs about $\log_2 n$ comparisons.

A **heap** gives the smallest item in $O(1)$, and it adds or removes items in $O(\log n)$. A min-heap of size $k$ keeps the $k$ largest values seen so far, so the $k$-th largest of $n$ numbers costs $O(n \log k)$ instead of sorting. Worked example. The $4$th largest of $[3, 2, 3, 1, 2, 4, 5, 5, 6]$ is 4, because duplicates count separately. Sorted from the top, the values are $6, 5, 5, 4$.

Running median needs two heaps. A max-heap holds the lower half and a min-heap the upper half, with sizes differing by at most one. The median is then at the top of one heap or the average of the two tops. Worked example. Numbers arriving as $5, 15, 1, 3$ give running medians $5, 10, 5, 4$.

**Merge intervals** sorts by start and sweeps left to right. An interval merges into the current block when its start is at most the block's end, and the new end is the larger of the two ends. Worked example. $[1,3], [2,6], [8,10], [15,18]$ becomes $[1,6], [8,10], [15,18]$.

_Practice:_ [Binary Search](problem:dsa-binary-search) · [Find Running Median](problem:dsa-running-median) · [Kth Largest Element](problem:dsa-kth-largest) · [Merge Intervals](problem:dsa-merge-intervals)

## Linked structures and trees

A **linked list** has $O(1)$ insertion at a known node but $O(n)$ search. Adding two numbers stored least-significant digit first works like school column addition. Walk both lists together, carry the overflow, and add a final node if a carry is left over.

An **LRU cache** pairs a hash map with a doubly linked list. The map finds a node in $O(1)$. The list keeps nodes ordered by recency, and unlinking a node is $O(1)$ because each node knows its neighbours. Both `get` and `put` must move the touched key to the front. Forgetting that on `put` is the classic bug.

A **binary tree** is walked in three orders. Preorder records a node before its children, inorder between them, and postorder after both. For a root 1 with children 2 and 3, the results are $[1, 2, 3]$, $[2, 1, 3]$ and $[2, 3, 1]$. Each walk costs $O(n)$.

A **sparse vector** keeps only its non-zero entries, in a dictionary. The dot product only needs indices that are non-zero in both vectors. Iterating the smaller side and looking up the other costs $O(\min(k_1, k_2))$, where $k_1$ and $k_2$ are the non-zero counts.

_Practice:_ [Add Two Numbers (Linked List)](problem:dsa-linked-list-sum) · [LRU Cache (Least Recently Used)](problem:dsa-lru-cache) · [Binary Tree Traversal](problem:dsa-binary-tree) · [Sparse Vector Multiplication](problem:dsa-sparse-vector)

## Graphs: cycles, order and shortest paths

**Union-find** tracks groups of connected nodes. `find` returns a group's representative and `union` merges two groups. With path compression and union by size, each operation is nearly constant time. Worked example. Three computers linked by cables $0$-$1$, $1$-$2$ and $2$-$0$ form a loop. A forest on $n$ nodes with $c$ components has $n - c$ edges. Here $n - c = 3 - 1 = 2$, and a third cable closes a cycle.

A **topological order** lists tasks so that each one comes after its prerequisites. It exists exactly when the directed graph has no cycle. **Kahn's algorithm** repeatedly removes tasks with no unfinished prerequisites. Leftover tasks reveal cycles.

**Dijkstra's algorithm** finds shortest distances from one source, provided no edge is negative. It always settles the closest unsettled node, because no later detour can be shorter. Worked example. Edges $0 \to 1$ of length 4, $0 \to 2$ of length 1, $2 \to 1$ of length 2 and $1 \to 3$ of length 5 give distances $[0, 3, 1, 8]$. The route to city 1 is cheaper through city 2.

_Practice:_ [Cycle Detection (Union-Find)](problem:dsa-graph-cycles) · [Topological Sort (DAG)](problem:dsa-topological-sort) · [Shortest Path (Dijkstra)](problem:dsa-graph-shortest-path) · [Order Book (Matching Engine)](problem:dsa-order-book)

## Dynamic programming

Dynamic programming (DP) solves a problem by solving smaller versions once and storing the answers in a table. It works when the answer for a larger input depends only on answers for smaller inputs. Without the table, sub-problems repeat.

The **longest common subsequence** of two strings uses a table with a cell for each pair of prefixes. A matching last character adds one to the diagonal cell. A mismatch takes the better of the two neighbours. The table costs $O(mn)$. Worked example. For `abcde` and `ace` the answer is 3.

The **0/1 knapsack** problem chooses items, each taken once or not at all, to maximize value under a weight limit. The state is the best value using the first items with a given capacity. Iterating capacities from high to low lets each item be used once. The code below solves the example with capacity 10 and items of weight and value $(6, 7)$, $(5, 5)$, $(5, 5)$.

```python
def knapsack(items, capacity):
    best = [0] * (capacity + 1)
    for weight, value in items:
        for c in range(capacity, weight - 1, -1):
            best[c] = max(best[c], best[c - weight] + value)
    return best[capacity]

print(knapsack([(6, 7), (5, 5), (5, 5)], 10))
```

Output: `10`. A greedy rule that takes the best value-per-weight first fails here. It takes the $(6, 7)$ item, which has the highest ratio, leaves 4 units, and ends with 7. The best choice is the two weight-5 items, for 10. Time is $O(n \cdot \text{capacity})$.

_Practice:_ [Longest Common Subsequence](problem:dsa-lcs) · [Knapsack (0/1)](problem:dsa-knapsack) · [Longest Palindromic Substring](problem:dsa-palindrome)

## Systems: rate limits and hashing rings

A **token bucket** holds up to `capacity` tokens and refills at a fixed rate. Each request spends one token and is rejected when none remain. Each call is $O(1)$. Worked example. With capacity 3 and one token per second, three requests at once pass, a fourth is rejected, and after 2 idle seconds exactly 2 more pass.

With the naive rule `server = hash(key) % N`, adding a server changes almost every key's server. A **consistent hashing ring** places servers and keys on a circle. A key belongs to the first server clockwise from it. Adding one server moves only the keys in the arc before it, roughly $1/(N+1)$ of them. Servers are placed at many virtual points to even out the arcs.

_Practice:_ [Rate Limiter (Token Bucket)](problem:dsa-rate-limiter) · [Key-Value Store (Consistent Hashing)](problem:dsa-kv-store)

## Common mistakes

- **Assuming hash lookups are always $O(1)$.** A bad hash function puts every key in one bucket. Fix: use a well-mixed hash.
- **Updating the LRU list only on `get`.** Fix: move the key to the front on `put` too.
- **Using greedy for the 0/1 knapsack.** Fix: use the DP table.
- **Sweeping intervals without sorting.** Merge intervals only works after sorting by start. Fix: sort first.

## Check yourself

1. Why do two heaps give the median without re-sorting?
2. In the 0/1 knapsack, why must capacities run from high to low?
3. Why does Dijkstra fail on a graph with a negative edge?
4. Why does a consistent hashing ring move fewer keys than `hash % N` when a server is added?

<details class="answers">
<summary>Show answers</summary>

1. The two middle values sit at the tops of the two heaps. Each insert costs $O(\log n)$, so the median is always ready.
2. Going high to low, each update reads older values, so an item is used once. Going low to high turns it into unbounded knapsack.
3. Dijkstra settles a node once no unfinished path can beat it. A negative edge can give a later detour a shorter total, so that promise breaks. Bellman-Ford handles negative edges.
4. Only the keys in the arc before the new server move to it. With `hash % N`, changing $N$ changes the remainder for most keys.

</details>
