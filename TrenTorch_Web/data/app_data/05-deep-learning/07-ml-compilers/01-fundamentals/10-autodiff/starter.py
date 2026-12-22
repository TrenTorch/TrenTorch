import math


def solve(program: list, inputs: dict) -> dict:
    """
    program: statements [out, op, *args] on scalars, each name assigned once.
             ops: add, sub, mul, exp, relu
    inputs: dict mapping an input name to a float

    Returns:
        {input name: d(last statement's value) / d(input)} for every input,
        0.0 for an input that is not used. Raise ValueError for an unknown op.
    """
    # TODO: forward pass, then walk the statements backwards adding gradients
    pass
