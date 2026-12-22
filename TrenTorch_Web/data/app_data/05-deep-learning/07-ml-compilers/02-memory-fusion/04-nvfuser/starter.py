def solve(program: list, inputs: list) -> str:
    """
    Source text of `def kernel(<inputs>)` for the program.

    One line per statement: "    out = expression" (4 spaces), then
    "    return last_out". add a + b, sub a - b, mul a * b, neg -a,
    relu max(a, 0). Lines joined with "\\n", no trailing newline.
    Raise ValueError for an unknown op.
    """
    # TODO
    pass


def compile_kernel(source: str):
    """Run the source with exec and return the function named kernel."""
    # TODO
    pass
