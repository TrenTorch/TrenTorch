import random
from collections import OrderedDict

from _load import load_solution

_module = load_solution(__file__)
LRUCache = _module.LRUCache


def test_classic_sequence():
    c = LRUCache(2)
    c.put(1, 1)
    c.put(2, 2)
    assert c.get(1) == 1
    c.put(3, 3)
    assert c.get(2) == -1
    c.put(4, 4)
    assert c.get(1) == -1
    assert c.get(3) == 3
    assert c.get(4) == 4


def test_missing_key():
    c = LRUCache(2)
    assert c.get(7) == -1


def test_update_changes_the_value_without_growing():
    c = LRUCache(2)
    c.put(1, 1)
    c.put(1, 100)
    c.put(2, 2)
    assert c.get(1) == 100
    assert c.get(2) == 2


def test_put_of_an_existing_key_counts_as_a_use():
    c = LRUCache(2)
    c.put(1, 1)
    c.put(2, 2)
    c.put(1, 10)  # key 1 is now the most recent, so 2 is the oldest
    c.put(3, 3)
    assert c.get(2) == -1
    assert c.get(1) == 10
    assert c.get(3) == 3


def test_get_counts_as_a_use():
    c = LRUCache(3)
    c.put(1, 1)
    c.put(2, 2)
    c.put(3, 3)
    c.get(1)
    c.put(4, 4)  # evicts 2, the oldest unused
    assert c.get(2) == -1
    assert c.get(1) == 1
    assert c.get(3) == 3
    assert c.get(4) == 4


def test_capacity_one():
    c = LRUCache(1)
    c.put(1, 1)
    c.put(2, 2)
    assert c.get(1) == -1
    assert c.get(2) == 2
    c.put(2, 3)
    assert c.get(2) == 3


def test_a_missed_get_changes_nothing():
    c = LRUCache(2)
    c.put(1, 1)
    c.put(2, 2)
    assert c.get(99) == -1
    c.put(3, 3)  # still evicts 1
    assert c.get(1) == -1
    assert c.get(2) == 2


def test_zero_values_are_stored():
    c = LRUCache(2)
    c.put(1, 0)
    assert c.get(1) == 0


def test_instances_are_independent():
    a, b = LRUCache(1), LRUCache(1)
    a.put(1, 1)
    assert b.get(1) == -1


def test_random_against_ordered_dict():
    rng = random.Random(5)
    for capacity in (1, 2, 3, 7, 20):
        c = LRUCache(capacity)
        model = OrderedDict()
        for _ in range(4000):
            key = rng.randint(0, capacity * 2)
            if rng.random() < 0.5:
                value = rng.randint(0, 1000)
                c.put(key, value)
                model[key] = value
                model.move_to_end(key)
                if len(model) > capacity:
                    model.popitem(last=False)
            else:
                expected = -1
                if key in model:
                    expected = model[key]
                    model.move_to_end(key)
                assert c.get(key) == expected


def test_many_operations_stay_fast():
    c = LRUCache(1000)
    for i in range(100000):
        c.put(i, i)
        if i % 3 == 0:
            c.get(i - 500)
    assert c.get(99999) == 99999
    assert c.get(0) == -1
