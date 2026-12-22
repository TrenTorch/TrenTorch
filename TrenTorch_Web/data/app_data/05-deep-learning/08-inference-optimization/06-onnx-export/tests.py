import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
to_graph = _module.to_graph
validate = _module.validate
sort_nodes = _module.sort_nodes

PROGRAM = [["h", "matmul", "x", "w"], ["y", "relu", "h"]]


def test_to_graph_example():
    g = to_graph(PROGRAM, ["x", "w"])
    assert g == {
        "inputs": ["x", "w"],
        "nodes": [
            {"op": "matmul", "inputs": ["x", "w"], "output": "h"},
            {"op": "relu", "inputs": ["h"], "output": "y"},
        ],
        "outputs": ["y"],
    }


def test_explicit_outputs_and_new_lists():
    inputs, outputs = ["x", "w"], ["h", "y"]
    g = to_graph(PROGRAM, inputs, outputs)
    assert g["outputs"] == ["h", "y"]
    assert g["inputs"] is not inputs and g["outputs"] is not outputs
    inputs.append("z")
    assert g["inputs"] == ["x", "w"]


def test_nodes_with_no_inputs():
    g = to_graph([["c", "const"]], [])
    assert g["nodes"] == [{"op": "const", "inputs": [], "output": "c"}]


def test_a_good_graph_is_valid():
    assert validate(to_graph(PROGRAM, ["x", "w"])) == []


def test_undefined_input():
    g = {"inputs": ["x"], "nodes": [{"op": "relu", "inputs": ["z"], "output": "y"}], "outputs": ["y"]}
    assert validate(g) == ["node 0: input 'z' is not defined"]


def test_use_before_definition():
    g = to_graph([["y", "relu", "h"], ["h", "neg", "x"]], ["x"])
    assert validate(g) == ["node 0: input 'h' is not defined"]


def test_duplicate_output_names():
    g = to_graph([["h", "neg", "x"], ["h", "relu", "x"]], ["x"])
    assert validate(g) == ["node 1: output 'h' is already defined"]
    g = to_graph([["x", "neg", "x"]], ["x"])
    assert validate(g) == ["node 0: output 'x' is already defined"]


def test_undefined_graph_output():
    g = to_graph(PROGRAM, ["x", "w"], ["y", "nope"])
    assert validate(g) == ["output 'nope' is not defined"]


def test_several_errors_in_order():
    g = {"inputs": ["a"], "nodes": [
        {"op": "add", "inputs": ["a", "b"], "output": "c"},
        {"op": "add", "inputs": ["c", "d"], "output": "c"},
    ], "outputs": ["e"]}
    assert validate(g) == [
        "node 0: input 'b' is not defined",
        "node 1: input 'd' is not defined",
        "node 1: output 'c' is already defined",
        "output 'e' is not defined",
    ]


def test_sort_keeps_a_valid_order():
    g = to_graph(PROGRAM, ["x", "w"])
    assert sort_nodes(g) == g


def test_sort_fixes_a_wrong_order():
    g = to_graph([["y", "relu", "h"], ["h", "neg", "x"]], ["x"])
    out = sort_nodes(g)
    assert [n["output"] for n in out["nodes"]] == ["h", "y"]
    assert validate(out) == []


def test_sort_picks_the_first_ready_node_in_the_original_order():
    g = to_graph([
        ["c", "add", "a", "b"],      # needs b
        ["b", "neg", "a"],
        ["d", "neg", "a"],
    ], ["a"])
    assert [n["output"] for n in sort_nodes(g)["nodes"]] == ["b", "c", "d"]


def test_sort_raises_for_a_missing_input_and_a_cycle():
    with pytest.raises(ValueError):
        sort_nodes(to_graph([["y", "relu", "nope"]], ["x"]))
    with pytest.raises(ValueError):
        sort_nodes(to_graph([["a", "neg", "b"], ["b", "neg", "a"]], ["x"]))


def test_sort_does_not_modify_its_input():
    g = to_graph([["y", "relu", "h"], ["h", "neg", "x"]], ["x"])
    snapshot = [dict(n) for n in g["nodes"]]
    sort_nodes(g)
    assert g["nodes"] == snapshot
    assert g["nodes"][0]["output"] == "y"


def test_random_shuffled_graphs():
    rng = random.Random(3)
    for _ in range(100):
        names = ["a", "b"]
        program = []
        for i in range(rng.randint(1, 25)):
            args = [rng.choice(names) for _ in range(rng.randint(0, 3))]
            program.append([f"t{i}", "op", *args])
            names.append(f"t{i}")
        shuffled = program[:]
        rng.shuffle(shuffled)
        out = sort_nodes(to_graph(shuffled, ["a", "b"]))
        assert validate(out) == []
        assert sorted(n["output"] for n in out["nodes"]) == sorted(p[0] for p in program)


def test_a_long_chain_in_reverse_order():
    n = 5000
    program = [[f"v{i}", "neg", f"v{i - 1}" if i else "x"] for i in range(n)]
    out = sort_nodes(to_graph(program[::-1], ["x"]))
    assert [node["output"] for node in out["nodes"]] == [f"v{i}" for i in range(n)]
