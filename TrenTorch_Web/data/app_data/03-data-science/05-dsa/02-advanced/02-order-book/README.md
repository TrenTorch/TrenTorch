---
name: dsa-order-book
title: 'Order Book (Matching Engine)'
tags: [dsa]
difficulty: Advanced
---

## Statement

### The problem

A trading exchange keeps an **order book**: the list of orders waiting to be filled. Buyers post a **bid** (the highest price they will pay) and sellers post an **ask** (the lowest price they will accept). When a new order can trade against orders already waiting, the exchange matches them immediately.

Implement the class `OrderBook`. The class and signatures are already in the editor.

- `add_order(side, price, quantity)`: `side` is `"buy"` or `"sell"`. Match the new order against the opposite side, then rest whatever is left on the book. Return `(order_id, trades)`.
- `cancel_order(order_id)`: remove a resting order. Return `True` if it was removed, `False` if the id is unknown, already cancelled, or fully filled.
- `get_best_bid()`: the highest price among resting buy orders, or `None`.
- `get_best_ask()`: the lowest price among resting sell orders, or `None`.

### Matching rules

- Order ids are `1, 2, 3, ...` in the order orders are added (every call to `add_order` uses one id).
- A **buy** order trades with resting sells whose price is **at most** the buy price, cheapest first. A **sell** order trades with resting buys whose price is **at least** the sell price, highest first.
- Among resting orders with the same price, the **earlier** order is filled first (price-time priority).
- Each match fills `min(remaining incoming, remaining resting)` units **at the resting order's price**, and is recorded as a trade `(price, quantity, resting_order_id)`.
- `trades` lists the trades in the order they happened. It is empty when nothing matched.
- If quantity is left over after matching, the rest of the order rests on the book at its own limit price, keeping its id. An order that was completely filled does not rest.

### Examples

```python
book = OrderBook()
book.add_order("sell", 101, 5)       # (1, [])      rests as the best ask
book.add_order("sell", 100, 3)       # (2, [])      a cheaper ask
book.get_best_ask()                  # 100
book.add_order("buy", 101, 4)        # (3, [(100, 3, 2), (101, 1, 1)])
book.get_best_ask()                  # 101  (4 units of order 1 remain)
book.add_order("buy", 99, 2)         # (4, [])      rests as the best bid
book.get_best_bid()                  # 99
book.cancel_order(4)                 # True
book.get_best_bid()                  # None
```

The buy at 101 first takes all 3 units of the cheaper sell (price 100, order 2), then 1 unit of the sell at 101 (order 1). Both trades happen at the **resting** order's price.

### Constraints

- `price` and `quantity` are positive integers.
- Up to 100 000 operations. Insert and cancel should be O(log n), not O(n).
- Cancelling an order must not disturb the priority of the other orders.

### Hints

<details>
<summary>Hint 1</summary>

Keep one heap per side. The ask heap is a min-heap keyed by `(price, order_id)`. The bid heap is a max-heap, which in Python means storing `(-price, order_id)`. Using the id as the second key gives time priority for free.

</details>

<details>
<summary>Hint 2</summary>

Removing from the middle of a heap is awkward. Keep a dictionary of the open orders and **cancel lazily**: mark the order as gone in the dictionary, and discard stale entries when they reach the top of the heap (both while matching and in `get_best_bid` / `get_best_ask`).

</details>

## Theory

### The simple version

A market stall where buyers and sellers write their price on slips of paper. The best buyer and the best seller are always the ones at the front. If their prices cross, they trade; otherwise the slips wait.

### Key principles

- **Price-time priority:** best price first, and for equal prices the order that arrived first. It is the fairest rule and the standard one.
- A heap gives you the best order in O(1) and adds or removes the best one in O(log n).
- Trades happen at the **resting** order's price, so an aggressive order can get a better price than it asked for ("price improvement").
- **Lazy deletion** keeps cancel cheap: the order is dropped from the dictionary immediately, and its dead heap entry is thrown away only when it reaches the top.
- The spread (best ask minus best bid) is positive whenever the book is correctly matched; a crossed book would mean a missed trade.

## Explanation

The solution stores each open order in `_orders[id] = [side, price, remaining]`, plus two heaps of `(key, id)` where the key is `price` for asks and `-price` for bids, so the id breaks ties in arrival order. `add_order` repeatedly looks at the best entry of the opposite heap: stale entries (cancelled or filled) are popped, a price that does not cross ends the loop, otherwise it fills `min(remaining, resting)` at the resting price, records the trade, and pops the resting order when it reaches zero. Leftover quantity is stored in `_orders` and pushed on its own heap. `cancel_order` deletes the dictionary entry, which makes its heap entry stale. `get_best_bid` and `get_best_ask` discard stale tops first.
