# Data Storage and Retrieval

Every data question is a question about where the bytes are and how many of them must be read. A hash table, a sorted index, a heap, a cache and a Bloom filter each answer one kind of question cheaply. A database combines them, and it adds rules for joins, aggregation, layout and safety. This chapter explains the ideas behind those structures and the costs they hide.

## Finding one key: hash tables and Bloom filters

A **hash table** turns a key into a number, then uses that number as a bucket position. A lookup reads one bucket, whatever the table size. Two keys can land in the same bucket, a **collision**. The **load factor** $\alpha = n / m$ is entries per bucket. With a good hash function a lookup costs about $O(1 + \alpha)$, so tables **double** their size when $\alpha$ reaches a limit such as 0.75. Worked example. Twelve entries in 16 buckets give $\alpha = 12 / 16 = 0.75$, which is exactly the point to double.

A **Bloom filter** is a bit array with $k$ hash functions. Adding an item sets $k$ bits. A lookup answers "definitely absent" if any bit is 0, and "possibly present" if all are 1. It never says "absent" for an item that was added, but it sometimes says "present" for one that was not. The false-positive rate is about $(1 - e^{-kn/m})^k$, where $m$ is the number of bits. Sizing uses $m \approx -n \ln p / (\ln 2)^2$, which is about 9.6 bits per item for a 1% error rate. With 9.6 bits per item and $k = 7$, the rate is 0.00997.

```python
import math

def bloom_fp(bits_per_item, k):
    return (1 - math.exp(-k / bits_per_item)) ** k

print(round(bloom_fp(9.6, 7), 5))
```

Output: `0.00997`

Use it as a pre-filter: pay for the expensive read only on "possibly present". It cannot delete items, because clearing a bit may erase another item.

_Practice:_ [Hash Tables](problem:data-storage-hash-tables) · [Bloom Filters](problem:data-storage-bloom-filter)

## Ranges and disks: sorted indexes and B-trees

A hash table answers "is this exact key here?" but not "every price between 10 and 20". For ranges, keep data **sorted** and use **binary search**. Each comparison halves the interval, so a sorted array of $n$ values needs at most $\lceil \log_2(n + 1) \rceil$ comparisons. For a million values that is 20.

On disk, the cost is not comparisons but **page reads**, one per block of storage. A binary search over a disk-sized array touches about 20 different blocks. A **B-tree** puts many keys in each page. With fanout $f$, the height is $h = \lceil \log_f n \rceil$, and a point lookup reads exactly $h$ pages. Worked example. With fanout 100, a million keys need height 3, and a billion keys need height 5. A binary tree of a million keys needs 20 levels, so the wide page is what makes the difference.

Inserting into a sorted Python list shifts the items after the new one, which is why large indexes use trees.

_Practice:_ [Binary Search & Sorted Indexes](problem:data-storage-binary-search) · [B-Tree Indexes](problem:data-storage-btree-index)

## Keeping only what you need: heaps and LRU caches

Often you need only the extreme: the ten best scores out of ten million. A **heap** keeps just enough order to return the minimum quickly. Push and pop cost $O(\log n)$. A top-$k$ query keeps a heap of size $k$, which costs $O(n \log k)$ time and $O(k)$ memory. Sorting everything costs $O(n \log n)$. Worked example. For $n = 10^7$ and $k = 10$, the ratio of work is $\log_2 n / \log_2 k = 23.25 / 3.32 \approx 7$, so the heap does about seven times less comparison work.

A **cache** must decide what to evict when it is full. **Least recently used** (LRU) evicts the entry untouched for the longest time. Making both `get` and `put` $O(1)$ needs two structures. A dictionary maps keys to nodes, and a doubly linked list orders the nodes by recency. Moving a node to the front takes a few pointer updates. The number that judges a cache is its **hit rate**.

```python
from collections import OrderedDict

def lru(cap, seq):
    c = OrderedDict()
    hits = 0
    for k in seq:
        if k in c:
            hits += 1
            c.move_to_end(k)
        else:
            if len(c) == cap:
                c.popitem(last=False)
            c[k] = True
    return hits / len(seq)

print(round(lru(2, [1, 2, 1, 3, 2, 1]), 4))
```

Output: `0.1667`. Trace it. The second access to 1 is the only hit. Key 3 evicts 2, key 2 evicts 1, and key 1 evicts 3. One hit in six requests.

A one-time scan can flush every useful entry, which is LRU's known weakness.

_Practice:_ [Heaps & Top-K](problem:data-storage-heaps-top-k) · [LRU Cache](problem:data-storage-lru-cache)

## Combining and summarizing tables

A **join** pairs rows from two tables that share a key. A nested loop compares every pair, which is $O(nm)$. For two tables of $10^4$ rows that is $10^8$ comparisons. A **hash join** builds a hash table on the smaller side and probes it with the other, which costs about $O(n + m)$, or 20,000 operations here. A **sort-merge join** sorts both sides and walks them together. A query planner chooses among these from table size estimates.

A **group-by** splits rows by key and collapses each group to one row of summaries: count, sum, mean. `HAVING` filters groups after aggregating, and `WHERE` filters rows before grouping.

A **window function** keeps every row and adds a value computed from related rows. A running sum restarts in each partition. A `RANK` gives equal values the same rank and skips the next one. A seven-day moving average looks only backwards. A window that includes future rows gives the model the answer, which is leakage in time.

_Practice:_ [Joins](problem:data-storage-joins) · [Group-By & Aggregation](problem:data-storage-group-by) · [Window Functions](problem:data-storage-window-functions)

## Layout on disk and safe changes

A table is a grid, but storage is a line of bytes, so the layout must be chosen. **Row storage** keeps each record together. It suits fetching or changing one customer. **Columnar storage** keeps each column together. For a table with $c$ columns, a query that needs $q$ of them reads $q/c$ of the bytes a row store reads. Worked example. A 20-column table with a query on 2 columns reads one tenth as much. Columns also compress well. **Run-length encoding** stores $[A, A, A, B, B, A]$ as $[(A, 3), (B, 2), (A, 1)]$, so a sorted, repeating column shrinks a lot.

A **transaction** groups writes so they all take effect or none do. Moving 100 from account A to account B is two writes. If the machine fails between them, the 100 is lost. The database promise is called ACID: atomic, consistent, isolated and durable.

Queries run as a pipeline. Scan, filter, project, sort and limit pass rows along one at a time. `LIMIT 10` can stop early, but a sort must see every row before it outputs one. Filter before limit, or you may drop rows you needed.

_Practice:_ [Row & Columnar Storage](problem:data-storage-columnar-storage) · [Transactions](problem:data-storage-transactions) · [Query Execution Pipeline](problem:data-storage-query-pipeline)

## Common mistakes

- **Using a hash table for a range.** A hash scatters neighbours, so "between 10 and 20" needs a sorted index. Fix: sort and use binary search or a B-tree.
- **Believing a Bloom "present" is certain.** It may be a false positive. Fix: confirm with the exact check after a "possibly present".
- **Sorting everything to find the top k.** Fix: keep a heap of size $k$.
- **Computing window features with future rows.** Fix: use only rows before the current one.

## Check yourself

1. A hash table holds 12 entries in 16 buckets. Why does the doubling rule trigger here?
2. Why does a B-tree with fanout 100 need only 3 page reads for a million keys, when a binary search needs about 20?
3. A cache holds 2 entries and sees the keys 1, 2, 1, 3. Which request is a hit, and what is evicted at key 3?
4. A query needs 2 of 20 columns. Roughly how much less data does a columnar layout read than a row layout?
5. Why must a `LIMIT 10` query that sorts its input wait for every row before it can output anything?

<details class="answers">
<summary>Show answers</summary>

1. The load factor is $12/16 = 0.75$, the limit at which the table doubles to keep lookups fast.
2. Each page holds 100 keys, so each read cuts the search by a factor of 100. Three levels cover a million keys ($\lceil \log_{100} 10^6 \rceil = 3$). Binary search cuts by 2 per step, so it needs about 20 steps, each possibly a separate page read.
3. Key 1 at the third request is the hit. Key 3 evicts key 2, which was the least recently used.
4. About ten times less: 2 of 20 columns means $2/20 = 1/10$ of the bytes.
5. Sorting must see every row to know which comes first. Filter and limit can stream; sort cannot.

</details>
