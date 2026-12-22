import random

import pytest

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
compile_kernel = _module.compile_kernel

EXAMPLE = [["t", "mul", "x", "y"], ["u", "add", "t", "x"], ["v", "relu", "u"]]


def test_exact_text_of_the_example():
    assert solve(EXAMPLE, ["x", "y"]) == (
        "def kernel(x, y):\n"
        "    t = x * y\n"
        "    u = t + x\n"
        "    v = max(u, 0)\n"
        "    return v"
    )


def test_every_op_is_generated():
    program = [["a", "add", "x", "y"], ["b", "sub", "a", "y"], ["c", "mul", "b", "x"], ["d", "neg", "c"], ["e", "relu", "d"]]
    source = solve(program, ["x", "y"])
    lines = source.split("\n")
    assert lines[1:] == [
        "    a = x + y",
        "    b = a - y",
        "    c = b * x",
        "    d = -c",
        "    e = max(d, 0)",
        "    return e",
    ]


def test_one_line_per_statement_plus_header_and_return():
    source = solve(EXAMPLE, ["x", "y"])
    assert len(source.split("\n")) == len(EXAMPLE) + 2
    assert not source.endswith("\n")


def test_the_parameters_follow_the_input_order():
    assert solve([["o", "neg", "b"]], ["b", "a"]).startswith("def kernel(b, a):")
    assert solve([["o", "neg", "a"]], ["a"]).startswith("def kernel(a):")


def test_compiled_kernel_runs():
    f = compile_kernel(solve(EXAMPLE, ["x", "y"]))
    assert f(2, 3) == 8
    assert f(-2, 3) == 0
    assert f(x=1, y=1) == 2


def test_each_compile_gives_its_own_function():
    f = compile_kernel(solve([["o", "neg", "a"]], ["a"]))
    g = compile_kernel(solve([["o", "mul", "a", "a"]], ["a"]))
    assert f(3) == -3 and g(3) == 9


def test_unknown_op():
    with pytest.raises(ValueError):
        solve([["o", "tanh", "a"]], ["a"])


def test_random_programs_match_a_direct_interpreter():
    rng = random.Random(3)
    ops2, ops1 = ["add", "sub", "mul"], ["neg", "relu"]
    for _ in range(150):
        names = ["a", "b", "c"]
        program = []
        for i in range(rng.randint(1, 10)):
            op = rng.choice(ops2 + ops1)
            args = [rng.choice(names) for _ in range(2 if op in ops2 else 1)]
            program.append([f"t{i}", op, *args])
            names.append(f"t{i}")
        env = {"a": rng.randint(-5, 5), "b": rng.randint(-5, 5), "c": rng.randint(-5, 5)}
        direct = dict(env)
        for out, op, *args in program:
            v = [direct[x] for x in args]
            direct[out] = {"add": lambda: v[0] + v[1], "sub": lambda: v[0] - v[1], "mul": lambda: v[0] * v[1],
                           "neg": lambda: -v[0], "relu": lambda: max(v[0], 0)}[op]()
        kernel = compile_kernel(solve(program, ["a", "b", "c"]))
        assert kernel(**env) == direct[program[-1][0]]


def test_solve_does_not_run_the_program():
    # Generating text must not need any values: a program using unbound names still generates.
    assert "x + y" in solve([["o", "add", "x", "y"]], ["x", "y"])
