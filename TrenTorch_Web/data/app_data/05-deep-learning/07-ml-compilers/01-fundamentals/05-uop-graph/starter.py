class UOpGraph:
    """A graph of operations where equal nodes are stored once (hash-consing)."""

    def __init__(self):
        # TODO: a list of nodes and a dict from (op, srcs, arg) to the id
        pass

    def add(self, op: str, srcs=(), arg=None) -> int:
        """Return the id of the node (op, tuple(srcs), arg), creating it if new."""
        # TODO
        pass

    def node(self, i: int):
        """Return (op, srcs, arg) of node i; srcs is a tuple of ids."""
        # TODO
        pass

    def __len__(self) -> int:
        # TODO
        pass

    def toposort(self, root: int) -> list:
        """
        Ids reachable from root, each once, sources before users.
        Depth-first post-order, visiting srcs left to right.
        Use an explicit stack: the graph can be 100 000 nodes deep.
        """
        # TODO
        pass
