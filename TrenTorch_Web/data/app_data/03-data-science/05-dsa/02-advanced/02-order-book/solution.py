import heapq


class OrderBook:
    """A limit order book with price-time priority matching."""

    def __init__(self):
        self._next_id = 1
        self._bids = []  # (-price, id)
        self._asks = []  # (price, id)
        self._orders = {}  # id -> [side, price, remaining]

    def _clean(self, heap):
        while heap and heap[0][1] not in self._orders:
            heapq.heappop(heap)

    def add_order(self, side, price, quantity):
        order_id = self._next_id
        self._next_id += 1
        trades = []
        remaining = quantity
        book = self._asks if side == "buy" else self._bids
        while remaining > 0:
            self._clean(book)
            if not book:
                break
            key, rest_id = book[0]
            rest_price = key if side == "buy" else -key
            if side == "buy" and rest_price > price:
                break
            if side == "sell" and rest_price < price:
                break
            resting = self._orders[rest_id]
            fill = min(remaining, resting[2])
            trades.append((rest_price, fill, rest_id))
            remaining -= fill
            resting[2] -= fill
            if resting[2] == 0:
                heapq.heappop(book)
                del self._orders[rest_id]
        if remaining > 0:
            self._orders[order_id] = [side, price, remaining]
            if side == "buy":
                heapq.heappush(self._bids, (-price, order_id))
            else:
                heapq.heappush(self._asks, (price, order_id))
        return order_id, trades

    def cancel_order(self, order_id):
        if order_id in self._orders:
            del self._orders[order_id]
            return True
        return False

    def get_best_bid(self):
        self._clean(self._bids)
        return -self._bids[0][0] if self._bids else None

    def get_best_ask(self):
        self._clean(self._asks)
        return self._asks[0][0] if self._asks else None
