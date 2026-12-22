import numpy as np


def solve(program: list, inputs: dict):
    """
    program: list of statements [out, op, *args]; op is one of
             add, sub, mul, matmul, relu, transpose, sum
    inputs: dict mapping a name to a NumPy array

    Returns:
        The value produced by the last statement. Raise ValueError for an
        unknown op or a name that has no value yet. Do not modify inputs.
    """
    # TODO: keep an environment dict and run the statements in order
    pass
