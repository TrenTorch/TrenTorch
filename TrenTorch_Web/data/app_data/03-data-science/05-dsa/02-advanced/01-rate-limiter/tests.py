import random

from _load import load_solution

_module = load_solution(__file__)
RateLimiter = _module.RateLimiter


def test_a_full_bucket_allows_a_burst():
    r = RateLimiter(3, 1)
    assert [r.is_allowed(0) for _ in range(4)] == [True, True, True, False]


def test_tokens_come_back_over_time():
    r = RateLimiter(3, 1)
    for _ in range(3):
        r.is_allowed(0)
    assert r.is_allowed(0) is False
    assert r.is_allowed(1) is True
    assert r.is_allowed(1) is False


def test_fractional_time():
    r = RateLimiter(3, 1)
    for _ in range(3):
        r.is_allowed(0)
    assert r.is_allowed(1) is True
    assert r.is_allowed(1.5) is False
    assert r.is_allowed(2) is True


def test_bucket_never_holds_more_than_capacity():
    r = RateLimiter(2, 1)
    assert r.is_allowed(0) is True
    # a very long idle time still only refills up to capacity (2)
    assert [r.is_allowed(1000) for _ in range(3)] == [True, True, False]


def test_a_rejected_request_spends_nothing():
    r = RateLimiter(2, 1)
    r.is_allowed(0)
    r.is_allowed(0)
    for _ in range(10):
        assert r.is_allowed(0) is False
    assert r.is_allowed(1) is True


def test_a_rejected_request_still_advances_the_clock():
    r = RateLimiter(1, 1)
    assert r.is_allowed(0) is True
    assert r.is_allowed(0.5) is False  # 0.5 tokens
    assert r.is_allowed(1) is True  # 0.5 + 0.5 = 1


def test_multi_token_requests():
    r = RateLimiter(5, 1)
    assert r.is_allowed(0, 3) is True
    assert r.is_allowed(0, 3) is False  # only 2 left, and nothing is spent
    assert r.is_allowed(0, 2) is True
    assert r.is_allowed(0, 1) is False


def test_request_larger_than_capacity_never_succeeds():
    r = RateLimiter(2, 10)
    assert r.is_allowed(0, 3) is False
    assert r.is_allowed(100, 3) is False
    assert r.is_allowed(100, 2) is True


def test_slow_refill_rate():
    r = RateLimiter(1, 0.5)  # one token every 2 seconds
    assert r.is_allowed(0) is True
    assert r.is_allowed(1) is False
    assert r.is_allowed(2) is True
    assert r.is_allowed(3) is False
    assert r.is_allowed(4) is True


def test_buckets_are_independent():
    a, b = RateLimiter(1, 1), RateLimiter(1, 1)
    assert a.is_allowed(0) is True
    assert b.is_allowed(0) is True
    assert a.is_allowed(0) is False


def test_steady_rate_over_a_long_time():
    r = RateLimiter(1, 2)  # 2 requests per second sustained
    allowed = sum(1 for step in range(1000) if r.is_allowed(step * 0.25))
    # one request every 0.5 s -> half of the 0.25 s ticks are allowed, plus the first
    assert allowed == 500


def test_random_against_a_reference_model():
    rng = random.Random(31)
    for _ in range(50):
        capacity = rng.randint(1, 6)
        rate = rng.choice([0.25, 0.5, 1, 2, 4])
        r = RateLimiter(capacity, rate)
        tokens, last, now = float(capacity), 0.0, 0.0
        for _ in range(300):
            now += rng.choice([0, 0, 0.25, 0.5, 1, 3])
            need = rng.randint(1, capacity + 1)
            tokens = min(capacity, tokens + (now - last) * rate)
            last = now
            expected = tokens >= need
            if expected:
                tokens -= need
            assert r.is_allowed(now, need) is expected, (capacity, rate, now, need)
