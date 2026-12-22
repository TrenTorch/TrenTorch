import heapq


def to_graph(program, inputs, outputs=None):
    nodes = [{"op": op, "inputs": list(args), "output": out} for out, op, *args in program]
    return {
        "inputs": list(inputs),
        "nodes": nodes,
        "outputs": list(outputs) if outputs is not None else [program[-1][0]],
    }


def validate(graph):
    defined = set(graph["inputs"])
    errors = []
    for i, node in enumerate(graph["nodes"]):
        for name in node["inputs"]:
            if name not in defined:
                errors.append(f"node {i}: input {name!r} is not defined")
        if node["output"] in defined:
            errors.append(f"node {i}: output {node['output']!r} is already defined")
        else:
            defined.add(node["output"])
    for name in graph["outputs"]:
        if name not in defined:
            errors.append(f"output {name!r} is not defined")
    return errors


def sort_nodes(graph):
    nodes = graph["nodes"]
    defined = set(graph["inputs"])
    waiting = {}                      # name -> nodes waiting for it
    missing = []
    ready = []
    for i, node in enumerate(nodes):
        need = {name for name in node["inputs"] if name not in defined}
        missing.append(len(need))
        for name in need:
            waiting.setdefault(name, []).append(i)
        if not need:
            heapq.heappush(ready, i)
    order = []
    while ready:
        i = heapq.heappop(ready)
        order.append(nodes[i])
        out = nodes[i]["output"]
        if out in defined:
            continue
        defined.add(out)
        for j in waiting.get(out, []):
            missing[j] -= 1
            if missing[j] == 0:
                heapq.heappush(ready, j)
    if len(order) != len(nodes):
        raise ValueError("some nodes can never run")
    return {"inputs": list(graph["inputs"]), "nodes": [dict(n) for n in order], "outputs": list(graph["outputs"])}
