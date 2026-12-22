import random

from _load import load_solution

_module = load_solution(__file__)
Trie = _module.Trie


def test_insert_and_search():
    t = Trie()
    t.insert("apple")
    assert t.search("apple") is True
    assert t.search("banana") is False


def test_a_prefix_is_not_a_word():
    t = Trie()
    t.insert("apple")
    assert t.search("app") is False
    assert t.search("appl") is False
    assert t.search("apples") is False


def test_starts_with():
    t = Trie()
    t.insert("apple")
    assert t.startsWith("app") is True
    assert t.startsWith("apple") is True
    assert t.startsWith("apples") is False
    assert t.startsWith("b") is False


def test_word_that_is_also_a_prefix():
    t = Trie()
    t.insert("apple")
    t.insert("app")
    assert t.search("app") is True
    assert t.search("apple") is True
    assert t.search("ap") is False


def test_duplicate_inserts_are_harmless():
    t = Trie()
    t.insert("cat")
    t.insert("cat")
    assert t.search("cat") is True
    assert t.startsWith("ca") is True


def test_empty_trie():
    t = Trie()
    assert t.search("a") is False
    assert t.startsWith("a") is False


def test_instances_do_not_share_state():
    a, b = Trie(), Trie()
    a.insert("hello")
    assert b.search("hello") is False
    assert b.startsWith("h") is False


def test_shared_prefixes():
    t = Trie()
    for w in ["car", "card", "care", "cart", "cat", "dog"]:
        t.insert(w)
    for w in ["car", "card", "care", "cart", "cat", "dog"]:
        assert t.search(w) is True
    assert t.search("ca") is False
    assert t.startsWith("car") is True
    assert t.startsWith("cab") is False
    assert t.startsWith("do") is True


def test_long_word():
    word = "ab" * 1000
    t = Trie()
    t.insert(word)
    assert t.search(word) is True
    assert t.search(word[:-1]) is False
    assert t.startsWith(word[:-1]) is True
    assert t.startsWith(word + "a") is False


def test_random_against_a_set():
    rng = random.Random(7)
    for trial in range(30):
        alphabet = "abc" if trial % 2 == 0 else "abcdefgh"
        words = set()
        t = Trie()
        for _ in range(rng.randint(1, 60)):
            w = "".join(rng.choice(alphabet) for _ in range(rng.randint(1, 6)))
            words.add(w)
            t.insert(w)
        for _ in range(200):
            q = "".join(rng.choice(alphabet) for _ in range(rng.randint(1, 7)))
            assert t.search(q) is (q in words), (sorted(words), q)
            assert t.startsWith(q) is any(w.startswith(q) for w in words), (sorted(words), q)
