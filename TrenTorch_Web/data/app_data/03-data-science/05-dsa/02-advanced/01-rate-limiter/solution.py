class RateLimiter:
    """A token bucket. The caller supplies the clock as `timestamp` in seconds."""

    def __init__(self, capacity: int, refill_rate: float):
        self.capacity = capacity
        self.refill_rate = refill_rate
        self.tokens = float(capacity)
        self.last = 0.0

    def refill(self, timestamp: float) -> None:
        elapsed = timestamp - self.last
        if elapsed > 0:
            self.tokens = min(self.capacity, self.tokens + elapsed * self.refill_rate)
        self.last = timestamp

    def is_allowed(self, timestamp: float, tokens_needed: int = 1) -> bool:
        self.refill(timestamp)
        if self.tokens >= tokens_needed:
            self.tokens -= tokens_needed
            return True
        return False
