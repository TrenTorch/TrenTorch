import hashlib
import json

from _load import load_solution

_module = load_solution(__file__)
KernelCache = _module.KernelCache


class Counter:
    def __init__(self):
        self.calls = 0

    def __call__(self, source, options):
        self.calls += 1
        return {"binary": f"compiled:{source}", "options": options, "id": self.calls}


def test_key_matches_the_specified_hash():
    c = KernelCache()
    expected = hashlib.sha256(("x+1" + "\0" + json.dumps({"a": 1, "b": 2}, sort_keys=True)).encode()).hexdigest()
    assert c.key("x+1", {"a": 1, "b": 2}) == expected


def test_key_ignores_option_order():
    c = KernelCache()
    assert c.key("k", {"opt": 3, "arch": "sm80"}) == c.key("k", {"arch": "sm80", "opt": 3})


def test_key_depends_on_the_source_and_every_option():
    c = KernelCache()
    base = c.key("k", {"opt": 3, "arch": "sm80"})
    assert c.key("k2", {"opt": 3, "arch": "sm80"}) != base
    assert c.key("k", {"opt": 2, "arch": "sm80"}) != base
    assert c.key("k", {"opt": 3, "arch": "sm90"}) != base
    assert c.key("k", {"opt": 3}) != base


def test_key_is_a_64_character_hex_string():
    key = KernelCache().key("k", {})
    assert len(key) == 64 and int(key, 16) >= 0


def test_source_and_options_cannot_be_confused():
    c = KernelCache()
    assert c.key("ab", {}) != c.key("a", {})
    assert c.key("a{}", {}) != c.key("a", {})


def test_first_call_compiles_second_call_hits():
    c, compile_fn = KernelCache(), Counter()
    first = c.get_or_compile("x+1", {"opt": 3}, compile_fn)
    second = c.get_or_compile("x+1", {"opt": 3}, compile_fn)
    assert first is second
    assert compile_fn.calls == 1
    assert (c.hits, c.misses) == (1, 1)


def test_same_options_in_another_order_hit():
    c, compile_fn = KernelCache(), Counter()
    a = c.get_or_compile("k", {"opt": 3, "arch": "sm80"}, compile_fn)
    b = c.get_or_compile("k", {"arch": "sm80", "opt": 3}, compile_fn)
    assert a is b and compile_fn.calls == 1


def test_different_kernels_do_not_collide():
    c, compile_fn = KernelCache(), Counter()
    a = c.get_or_compile("k", {"opt": 3}, compile_fn)
    b = c.get_or_compile("k", {"opt": 2}, compile_fn)
    d = c.get_or_compile("other", {"opt": 3}, compile_fn)
    assert len({a["id"], b["id"], d["id"]}) == 3
    assert (c.hits, c.misses) == (0, 3)


def test_compile_fn_gets_the_source_and_options():
    seen = []
    c = KernelCache()
    c.get_or_compile("src", {"x": [1, 2]}, lambda s, o: seen.append((s, o)) or "bin")
    assert seen == [("src", {"x": [1, 2]})]


def test_a_falsy_kernel_is_still_a_hit():
    c = KernelCache()
    calls = []

    def compile_fn(source, options):
        calls.append(1)
        return 0

    assert c.get_or_compile("k", {}, compile_fn) == 0
    assert c.get_or_compile("k", {}, compile_fn) == 0
    assert len(calls) == 1
    assert (c.hits, c.misses) == (1, 1)


def test_counters_over_many_calls():
    c, compile_fn = KernelCache(), Counter()
    for i in range(100):
        c.get_or_compile("k", {"n": i % 10}, compile_fn)
    assert compile_fn.calls == 10
    assert (c.hits, c.misses) == (90, 10)


def test_caches_are_independent():
    a, b = KernelCache(), KernelCache()
    a.get_or_compile("k", {}, Counter())
    assert (b.hits, b.misses) == (0, 0)
    counter = Counter()
    b.get_or_compile("k", {}, counter)
    assert counter.calls == 1
