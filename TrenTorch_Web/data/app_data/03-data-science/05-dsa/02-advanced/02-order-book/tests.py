import random

from _load import load_solution

_module = load_solution(__file__)
OrderBook = _module.OrderBook


class Reference:
    """A slow, obviously correct matching engine (plain lists, linear scans)."""

    def __init__(self):
        self.next_id = 1
        self.open = []  # dicts: id, side, price, qty

    def add_order(self, side, price, quantity):
        oid = self.next_id
        self.next_id += 1
        trades = []
        remaining = quantity
        while remaining > 0:
            if side == "buy":
                cands = [o for o in self.open if o["side"] == "sell" and o["price"] <= price]
                best = min(cands, key=lambda o: (o["price"], o["id"])) if cands else None
            else:
                cands = [o for o in self.open if o["side"] == "buy" and o["price"] >= price]
                best = min(cands, key=lambda o: (-o["price"], o["id"])) if cands else None
            if best is None:
                break
            fill = min(remaining, best["qty"])
            trades.append((best["price"], fill, best["id"]))
            remaining -= fill
            best["qty"] -= fill
            if best["qty"] == 0:
                self.open.remove(best)
        if remaining > 0:
            self.open.append({"id": oid, "side": side, "price": price, "qty": remaining})
        return oid, trades

    def cancel_order(self, oid):
        for o in self.open:
            if o["id"] == oid:
                self.open.remove(o)
                return True
        return False

    def best_bid(self):
        prices = [o["price"] for o in self.open if o["side"] == "buy"]
        return max(prices) if prices else None

    def best_ask(self):
        prices = [o["price"] for o in self.open if o["side"] == "sell"]
        return min(prices) if prices else None


def test_empty_book():
    b = OrderBook()
    assert b.get_best_bid() is None
    assert b.get_best_ask() is None


def test_resting_orders_set_the_best_prices():
    b = OrderBook()
    assert b.add_order("buy", 99, 5) == (1, [])
    assert b.add_order("buy", 100, 5) == (2, [])
    assert b.add_order("sell", 105, 5) == (3, [])
    assert b.add_order("sell", 103, 5) == (4, [])
    assert b.get_best_bid() == 100
    assert b.get_best_ask() == 103


def test_example_from_the_statement():
    b = OrderBook()
    assert b.add_order("sell", 101, 5) == (1, [])
    assert b.add_order("sell", 100, 3) == (2, [])
    assert b.get_best_ask() == 100
    assert b.add_order("buy", 101, 4) == (3, [(100, 3, 2), (101, 1, 1)])
    assert b.get_best_ask() == 101
    assert b.add_order("buy", 99, 2) == (4, [])
    assert b.get_best_bid() == 99
    assert b.cancel_order(4) is True
    assert b.get_best_bid() is None


def test_trade_happens_at_the_resting_price():
    b = OrderBook()
    b.add_order("sell", 100, 5)
    _, trades = b.add_order("buy", 120, 5)
    assert trades == [(100, 5, 1)]


def test_partial_fill_leaves_the_rest_resting():
    b = OrderBook()
    b.add_order("sell", 100, 3)
    oid, trades = b.add_order("buy", 100, 10)
    assert trades == [(100, 3, 1)]
    assert b.get_best_bid() == 100  # 7 units rest as a bid
    assert b.get_best_ask() is None
    _, trades = b.add_order("sell", 100, 7)
    assert trades == [(100, 7, oid)]
    assert b.get_best_bid() is None


def test_price_time_priority_at_the_same_price():
    b = OrderBook()
    b.add_order("sell", 100, 2)  # id 1
    b.add_order("sell", 100, 2)  # id 2
    _, trades = b.add_order("buy", 100, 3)
    assert trades == [(100, 2, 1), (100, 1, 2)]


def test_sell_matches_the_highest_bid_first():
    b = OrderBook()
    b.add_order("buy", 98, 1)
    b.add_order("buy", 100, 1)
    b.add_order("buy", 99, 1)
    _, trades = b.add_order("sell", 98, 3)
    assert trades == [(100, 1, 2), (99, 1, 3), (98, 1, 1)]


def test_no_trade_when_prices_do_not_cross():
    b = OrderBook()
    b.add_order("sell", 101, 5)
    _, trades = b.add_order("buy", 100, 5)
    assert trades == []
    assert b.get_best_bid() == 100
    assert b.get_best_ask() == 101


def test_cancel_removes_the_order():
    b = OrderBook()
    b.add_order("sell", 100, 5)
    b.add_order("sell", 102, 5)
    assert b.cancel_order(1) is True
    assert b.get_best_ask() == 102
    _, trades = b.add_order("buy", 105, 2)
    assert trades == [(102, 2, 2)]


def test_cancel_unknown_twice_or_filled_returns_false():
    b = OrderBook()
    assert b.cancel_order(99) is False
    b.add_order("sell", 100, 1)  # id 1
    assert b.cancel_order(1) is True
    assert b.cancel_order(1) is False
    b.add_order("sell", 100, 1)  # id 2
    b.add_order("buy", 100, 1)  # id 3, fills order 2 completely
    assert b.cancel_order(2) is False
    assert b.cancel_order(3) is False  # the buy never rested


def test_cancel_keeps_the_priority_of_other_orders():
    b = OrderBook()
    b.add_order("sell", 100, 1)  # 1
    b.add_order("sell", 100, 1)  # 2
    b.add_order("sell", 100, 1)  # 3
    b.cancel_order(1)
    _, trades = b.add_order("buy", 100, 2)
    assert trades == [(100, 1, 2), (100, 1, 3)]


def test_partially_filled_order_can_be_cancelled():
    b = OrderBook()
    b.add_order("sell", 100, 5)
    b.add_order("buy", 100, 2)
    assert b.cancel_order(1) is True
    assert b.get_best_ask() is None


def test_every_add_uses_an_id_even_when_fully_filled():
    b = OrderBook()
    assert b.add_order("sell", 100, 1)[0] == 1
    assert b.add_order("buy", 100, 1)[0] == 2  # filled at once, no resting order
    assert b.add_order("buy", 90, 1)[0] == 3


def test_random_against_the_reference_engine():
    rng = random.Random(41)
    for _ in range(40):
        fast, slow = OrderBook(), Reference()
        ids = []
        for _ in range(300):
            roll = rng.random()
            if roll < 0.75:
                side = rng.choice(["buy", "sell"])
                price = rng.randint(95, 105)
                qty = rng.randint(1, 6)
                a = fast.add_order(side, price, qty)
                b = slow.add_order(side, price, qty)
                assert a == b, (side, price, qty, a, b)
                ids.append(a[0])
            else:
                oid = rng.choice(ids) if ids and rng.random() < 0.9 else rng.randint(1, 500)
                assert fast.cancel_order(oid) is slow.cancel_order(oid)
            assert fast.get_best_bid() == slow.best_bid()
            assert fast.get_best_ask() == slow.best_ask()


def test_many_orders_stay_fast():
    b = OrderBook()
    for i in range(50000):
        b.add_order("buy", 1000 - (i % 500), 1)
    for i in range(50000):
        b.add_order("sell", 1001 + (i % 500), 1)
    assert b.get_best_bid() == 1000
    assert b.get_best_ask() == 1001
    for oid in range(1, 50001, 2):
        b.cancel_order(oid)
    _, trades = b.add_order("sell", 1, 100)
    assert len(trades) == 100
