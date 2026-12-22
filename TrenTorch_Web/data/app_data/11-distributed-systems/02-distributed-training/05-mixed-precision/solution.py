import numpy as np


def solve(master, grads, lr):
    new_master = master.astype(np.float32) - np.float32(lr) * grads.astype(np.float32)
    return new_master, new_master.astype(np.float16)


def naive_fp16_step(weights, grads, lr):
    return (weights - np.float16(lr) * grads).astype(np.float16)
