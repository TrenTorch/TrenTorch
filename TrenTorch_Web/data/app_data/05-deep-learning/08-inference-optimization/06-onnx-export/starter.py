def to_graph(program: list, inputs: list, outputs=None) -> dict:
    """
    {"inputs": [...], "nodes": [{"op", "inputs", "output"}, ...], "outputs": [...]}
    Nodes keep the statement order; outputs defaults to [last out]. New lists.
    """
    # TODO
    pass


def validate(graph: dict) -> list:
    """
    Error strings (empty = valid), checking nodes in order with a set of defined names:
      "node {i}: input {name!r} is not defined"
      "node {i}: output {name!r} is already defined"
      "output {name!r} is not defined"      (after the nodes, for each graph output)
    """
    # TODO
    pass


def sort_nodes(graph: dict) -> dict:
    """
    A new graph with the nodes in execution order: repeatedly take the node that is
    first in the original list among those whose inputs are all defined.
    Raise ValueError if some node can never run.
    """
    # TODO
    pass
