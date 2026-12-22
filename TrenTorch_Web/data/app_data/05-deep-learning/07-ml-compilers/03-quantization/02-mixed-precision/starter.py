FP32_OPS = {"softmax", "layernorm", "exp", "log", "sum", "loss"}


def assign(ops: list, fp32_ops=FP32_OPS) -> list:
    """'fp32' for ops in fp32_ops, 'fp16' for all the others."""
    # TODO
    pass


def count_casts(dtypes: list, input_dtype: str = "fp32") -> int:
    """Number of type changes between neighbours, starting from the input's type."""
    # TODO
    pass


def memory(sizes: list, dtypes: list) -> int:
    """Total bytes: sizes[i] elements at 2 bytes (fp16) or 4 bytes (fp32)."""
    # TODO
    pass


def solve(ops: list, sizes=None) -> dict:
    """
    {"dtypes": ..., "casts": ..., "fp16_fraction": ...} and, if sizes is given, "bytes".
    fp16_fraction is 0.0 for an empty list.
    """
    # TODO
    pass
