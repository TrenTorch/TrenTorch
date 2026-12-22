import numpy as np


def local_gradient(w, X, y):
    return (2.0 / len(X)) * X.T @ (X @ w - y)


def solve(w, X, y, workers):
    n = len(X)
    if workers < 1 or n % workers:
        raise ValueError("the number of rows must be divisible by the number of workers")
    m = n // workers
    grads = [local_gradient(w, X[k * m:(k + 1) * m], y[k * m:(k + 1) * m]) for k in range(workers)]
    return sum(grads) / workers
