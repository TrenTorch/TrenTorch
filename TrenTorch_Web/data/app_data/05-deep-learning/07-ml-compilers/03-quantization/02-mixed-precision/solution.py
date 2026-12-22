FP32_OPS = {"softmax", "layernorm", "exp", "log", "sum", "loss"}


def assign(ops, fp32_ops=FP32_OPS):
    return ["fp32" if op in fp32_ops else "fp16" for op in ops]


def count_casts(dtypes, input_dtype="fp32"):
    casts = 0
    previous = input_dtype
    for d in dtypes:
        if d != previous:
            casts += 1
        previous = d
    return casts


def memory(sizes, dtypes):
    return sum(size * (2 if d == "fp16" else 4) for size, d in zip(sizes, dtypes))


def solve(ops, sizes=None):
    dtypes = assign(ops)
    result = {
        "dtypes": dtypes,
        "casts": count_casts(dtypes),
        "fp16_fraction": dtypes.count("fp16") / len(dtypes) if dtypes else 0.0,
    }
    if sizes is not None:
        result["bytes"] = memory(sizes, dtypes)
    return result
