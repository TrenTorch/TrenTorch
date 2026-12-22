class OrderBook:
    """A limit order book with price-time priority matching."""

    def __init__(self):
        # TODO: next order id, one heap per side, and a dict of open orders
        pass

    def add_order(self, side: str, price: int, quantity: int):
        """
        side: "buy" or "sell"

        Match against the opposite side, rest any remainder, and return
        (order_id, trades) where trades is a list of
        (price, quantity, resting_order_id) in the order they happened.
        """
        # TODO
        pass

    def cancel_order(self, order_id: int) -> bool:
        """Remove a resting order. True if removed, False if unknown or not resting."""
        # TODO
        pass

    def get_best_bid(self):
        """Highest resting buy price, or None."""
        # TODO
        pass

    def get_best_ask(self):
        """Lowest resting sell price, or None."""
        # TODO
        pass
