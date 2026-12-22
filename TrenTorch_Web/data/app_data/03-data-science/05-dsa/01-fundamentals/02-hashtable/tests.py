import random

from _load import load_solution

_module = load_solution(__file__)
HashTable = _module.HashTable


def check_layout(t):
    """The table must be a real chained hash table."""
    assert len(t.buckets) == t.capacity
    assert sum(len(b) for b in t.buckets) == len(t)
    for index, bucket in enumerate(t.buckets):
        for entry in bucket:
            assert len(entry) == 2
            assert hash(entry[0]) % t.capacity == index


def test_put_and_get():
    t = HashTable()
    t.put("a", 1)
    t.put("b", 2)
    assert t.get("a") == 1
    assert t.get("b") == 2
    assert len(t) == 2


def test_missing_key_and_default():
    t = HashTable()
    assert t.get("x") is None
    assert t.get("x", "none") == "none"


def test_put_replaces_the_value():
    t = HashTable()
    t.put("a", 1)
    t.put("a", 2)
    assert t.get("a") == 2
    assert len(t) == 1


def test_a_stored_none_is_found():
    t = HashTable()
    t.put("a", None)
    assert t.get("a", "default") is None
    assert len(t) == 1


def test_remove():
    t = HashTable()
    t.put("a", 1)
    t.put("b", 2)
    assert t.remove("a") is True
    assert t.remove("a") is False
    assert t.remove("zzz") is False
    assert t.get("a") is None
    assert t.get("b") == 2
    assert len(t) == 1


def test_remove_then_put_again():
    t = HashTable()
    t.put(1, "x")
    t.remove(1)
    t.put(1, "y")
    assert t.get(1) == "y"
    assert len(t) == 1


def test_default_capacity_and_custom_capacity():
    assert HashTable().capacity == 8
    assert HashTable(16).capacity == 16
    assert len(HashTable(16).buckets) == 16


def test_colliding_keys_share_a_bucket():
    t = HashTable()
    for key in (0, 8, 16):  # hash(int) is the int, so all three map to bucket 0
        t.put(key, key * 10)
    assert len(t.buckets[0]) == 3
    assert [t.get(k) for k in (0, 8, 16)] == [0, 80, 160]
    assert t.remove(8) is True
    assert len(t.buckets[0]) == 2
    assert t.get(0) == 0 and t.get(16) == 160
    check_layout(t)


def test_keys_are_compared_with_equality():
    class Key:
        def __init__(self, v):
            self.v = v

        def __hash__(self):
            return 1  # every key collides

        def __eq__(self, other):
            return isinstance(other, Key) and self.v == other.v

    t = HashTable()
    for i in range(5):
        t.put(Key(i), i)
    assert len(t) == 5
    assert t.get(Key(3)) == 3
    t.put(Key(3), "three")
    assert t.get(Key(3)) == "three"
    assert len(t) == 5
    assert t.remove(Key(0)) is True
    assert t.get(Key(0)) is None


def test_resize_doubles_the_capacity():
    t = HashTable()
    for i in range(6):
        t.put(i, i)
    assert t.capacity == 8  # 6 > 0.75 * 8 is False
    t.put(6, 6)
    assert t.capacity == 16  # 7 > 6
    for i in range(7, 12):
        t.put(i, i)
    assert t.capacity == 16  # 12 > 12 is False
    t.put(12, 12)
    assert t.capacity == 32  # 13 > 12
    check_layout(t)
    assert [t.get(i) for i in range(13)] == list(range(13))


def test_replacing_a_value_never_resizes():
    t = HashTable()
    for i in range(6):
        t.put(i, i)
    for _ in range(50):
        t.put(3, "again")
    assert t.capacity == 8
    assert len(t) == 6


def test_removing_never_shrinks():
    t = HashTable()
    for i in range(20):
        t.put(i, i)
    big = t.capacity
    for i in range(20):
        t.remove(i)
    assert t.capacity == big
    assert len(t) == 0
    check_layout(t)


def test_mixed_key_types():
    t = HashTable()
    t.put("a", 1)
    t.put(2, "two")
    t.put((1, 2), "pair")
    t.put(None, "none-key")
    t.put(3.5, "float")
    assert t.get("a") == 1
    assert t.get(2) == "two"
    assert t.get((1, 2)) == "pair"
    assert t.get(None) == "none-key"
    assert t.get(3.5) == "float"


def test_negative_integer_keys():
    t = HashTable()
    for k in (-1, -8, -9, -100):
        t.put(k, str(k))
    for k in (-1, -8, -9, -100):
        assert t.get(k) == str(k)
    check_layout(t)


def test_random_operations_against_a_dict():
    rng = random.Random(11)
    for cap in (1, 8, 13):
        t = HashTable(cap)
        model = {}
        for _ in range(3000):
            key = rng.randint(0, 60)
            op = rng.random()
            if op < 0.5:
                value = rng.randint(0, 999)
                t.put(key, value)
                model[key] = value
            elif op < 0.75:
                assert t.get(key, "missing") == model.get(key, "missing")
            else:
                assert t.remove(key) is (key in model)
                model.pop(key, None)
            assert len(t) == len(model)
        check_layout(t)
        for key in range(61):
            assert t.get(key, "missing") == model.get(key, "missing")


def test_many_keys():
    t = HashTable()
    n = 20000
    for i in range(n):
        t.put(i, i * 2)
    assert len(t) == n
    assert t.get(12345) == 24690
    assert t.capacity >= n / 0.75 / 2
    for i in range(0, n, 2):
        assert t.remove(i) is True
    assert len(t) == n // 2
    assert t.get(2) is None and t.get(3) == 6
    check_layout(t)
