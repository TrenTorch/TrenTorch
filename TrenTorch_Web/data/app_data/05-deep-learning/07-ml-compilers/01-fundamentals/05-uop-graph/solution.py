class UOpGraph:
    """A graph of operations where equal nodes are stored once (hash-consing)."""

    def __init__(self):
        self._nodes = []
        self._index = {}

    def add(self, op, srcs=(), arg=None):
        key = (op, tuple(srcs), arg)
        existing = self._index.get(key)
        if existing is not None:
            return existing
        i = len(self._nodes)
        self._nodes.append(key)
        self._index[key] = i
        return i

    def node(self, i):
        return self._nodes[i]

    def __len__(self):
        return len(self._nodes)

    def toposort(self, root):
        order = []
        visited = {root}
        stack = [[root, 0]]
        while stack:
            entry = stack[-1]
            srcs = self._nodes[entry[0]][1]
            if entry[1] < len(srcs):
                src = srcs[entry[1]]
                entry[1] += 1
                if src not in visited:
                    visited.add(src)
                    stack.append([src, 0])
            else:
                order.append(entry[0])
                stack.pop()
        return order
