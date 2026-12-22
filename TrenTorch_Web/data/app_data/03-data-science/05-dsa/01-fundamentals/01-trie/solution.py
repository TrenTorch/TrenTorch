class _Node:
    __slots__ = ("children", "is_word")

    def __init__(self):
        self.children = {}
        self.is_word = False


class Trie:
    """A prefix tree for words made of lowercase letters a-z."""

    def __init__(self):
        self.root = _Node()

    def insert(self, word: str) -> None:
        """Add word to the trie."""
        node = self.root
        for ch in word:
            nxt = node.children.get(ch)
            if nxt is None:
                nxt = node.children[ch] = _Node()
            node = nxt
        node.is_word = True

    def _walk(self, text: str):
        node = self.root
        for ch in text:
            node = node.children.get(ch)
            if node is None:
                return None
        return node

    def search(self, word: str) -> bool:
        """Return True only if word was inserted as a complete word."""
        node = self._walk(word)
        return node is not None and node.is_word

    def startsWith(self, prefix: str) -> bool:
        """Return True if any inserted word starts with prefix."""
        return self._walk(prefix) is not None
