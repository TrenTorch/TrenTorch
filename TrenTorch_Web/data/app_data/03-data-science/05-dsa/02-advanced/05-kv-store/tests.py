import bisect
import hashlib
import random

from _load import load_solution

_module = load_solution(__file__)
ConsistentHashRing = _module.ConsistentHashRing

KEYS = [f"key-{i}" for i in range(10000)]


def md5_int(text):
    return int(hashlib.md5(text.encode()).hexdigest(), 16)


def expected_owner(nodes, replicas, key):
    """The rule from the statement, computed directly."""
    points = sorted((md5_int(f"{n}#{i}"), n) for n in nodes for i in range(replicas))
    positions = [p for p, _ in points]
    index = bisect.bisect_left(positions, md5_int(key))
    if index == len(points):
        index = 0
    return points[index][1]


def make(nodes, replicas=100):
    ring = ConsistentHashRing(replicas)
    for n in nodes:
        ring.add_node(n)
    return ring


def mapping(ring, keys=KEYS):
    return {k: ring.get_node(k) for k in keys}


def test_empty_ring_returns_none():
    assert ConsistentHashRing().get_node("anything") is None


def test_single_server_owns_everything():
    ring = make(["only"])
    assert {ring.get_node(k) for k in KEYS[:500]} == {"only"}


def test_keys_map_to_servers_on_the_ring():
    nodes = ["a", "b", "c"]
    ring = make(nodes)
    assert {ring.get_node(k) for k in KEYS[:1000]} <= set(nodes)


def test_owner_follows_the_ring_rule_including_the_wrap_around():
    for replicas in (1, 2, 5):
        nodes = ["alpha", "beta", "gamma", "delta"]
        ring = make(nodes, replicas)
        wrapped = 0
        top = max(md5_int(f"{n}#{i}") for n in nodes for i in range(replicas))
        for k in KEYS[:3000]:
            assert ring.get_node(k) == expected_owner(nodes, replicas, k), (replicas, k)
            if md5_int(k) > top:
                wrapped += 1
        assert wrapped > 0, "the test must include keys that wrap around"


def test_lookups_are_repeatable():
    ring = make(["a", "b", "c"])
    first = mapping(ring, KEYS[:500])
    assert mapping(ring, KEYS[:500]) == first


def test_same_servers_in_any_order_give_the_same_answer():
    one = make(["a", "b", "c", "d"])
    two = make(["d", "b", "a", "c"])
    assert mapping(one, KEYS[:2000]) == mapping(two, KEYS[:2000])


def test_adding_a_server_only_moves_keys_to_the_new_server():
    ring = make(["n1", "n2", "n3", "n4", "n5"])
    before = mapping(ring)
    ring.add_node("new")
    after = mapping(ring)
    moved = 0
    for k in KEYS:
        if after[k] != before[k]:
            assert after[k] == "new", (k, before[k], after[k])
            moved += 1
    assert 500 < moved < 3500  # about 1/6 of the keys (1667) move


def test_removing_a_server_only_moves_its_own_keys():
    ring = make(["n1", "n2", "n3", "n4", "n5"])
    before = mapping(ring)
    ring.remove_node("n3")
    after = mapping(ring)
    for k in KEYS:
        if before[k] != "n3":
            assert after[k] == before[k], k
        else:
            assert after[k] in {"n1", "n2", "n4", "n5"}
    assert "n3" in before.values()


def test_removing_then_adding_restores_the_mapping():
    ring = make(["a", "b", "c"])
    before = mapping(ring, KEYS[:2000])
    ring.remove_node("b")
    ring.add_node("b")
    assert mapping(ring, KEYS[:2000]) == before


def test_load_is_balanced_with_virtual_nodes():
    ring = make(["s1", "s2", "s3", "s4"], replicas=100)
    counts = {}
    for k in KEYS:
        owner = ring.get_node(k)
        counts[owner] = counts.get(owner, 0) + 1
    assert set(counts) == {"s1", "s2", "s3", "s4"}
    for node, count in counts.items():
        assert 1000 <= count <= 4000, (node, count)


def test_adding_the_same_server_twice_changes_nothing():
    ring = make(["a", "b"])
    before = mapping(ring, KEYS[:1000])
    ring.add_node("a")
    assert mapping(ring, KEYS[:1000]) == before


def test_removing_an_unknown_server_changes_nothing():
    ring = make(["a", "b"])
    before = mapping(ring, KEYS[:1000])
    ring.remove_node("zzz")
    assert mapping(ring, KEYS[:1000]) == before


def test_removing_the_last_server_empties_the_ring():
    ring = make(["a"])
    ring.remove_node("a")
    assert ring.get_node("k") is None
    ring.add_node("b")
    assert ring.get_node("k") == "b"


def test_one_replica_still_works():
    ring = make(["a", "b", "c"], replicas=1)
    assert {ring.get_node(k) for k in KEYS[:2000]} <= {"a", "b", "c"}


def test_instances_are_independent():
    one, two = make(["a"]), make(["b"])
    assert one.get_node("k") == "a"
    assert two.get_node("k") == "b"


def test_random_adds_and_removes_keep_every_key_on_a_live_server():
    rng = random.Random(6)
    ring = ConsistentHashRing(20)
    live = set()
    names = [f"srv{i}" for i in range(12)]
    for _ in range(200):
        n = rng.choice(names)
        if rng.random() < 0.5:
            ring.add_node(n)
            live.add(n)
        else:
            ring.remove_node(n)
            live.discard(n)
        owner = ring.get_node("some-key")
        if live:
            assert owner in live
        else:
            assert owner is None


def test_many_lookups():
    ring = make([f"s{i}" for i in range(50)], replicas=100)
    seen = {ring.get_node(f"user:{i}") for i in range(50000)}
    assert len(seen) == 50
