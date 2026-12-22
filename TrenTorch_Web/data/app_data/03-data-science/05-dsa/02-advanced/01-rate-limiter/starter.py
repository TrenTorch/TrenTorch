class RateLimiter:
    """A token bucket. The caller supplies the clock as `timestamp` in seconds."""

    def __init__(self, capacity: int, refill_rate: float):
        # TODO: the bucket starts full, with last refill time 0
        pass

    def refill(self, timestamp: float) -> None:
        """Add the tokens earned since the last refill (never above capacity)."""
        # TODO
        pass

    def is_allowed(self, timestamp: float, tokens_needed: int = 1) -> bool:
        """Refill, then spend tokens_needed if available. Return whether it was allowed."""
        # TODO
        pass
