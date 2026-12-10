import numpy as np


def _rmsnorm(x, gamma, eps=1e-6):
    rms = np.sqrt(np.mean(x * x, axis=-1, keepdims=True) + eps)
    return (x / rms) * gamma


def _silu(z):
    sig = np.where(z >= 0, 1.0 / (1.0 + np.exp(-z)), np.exp(z) / (1.0 + np.exp(z)))
    return z * sig


def _sigmoid(z):
    return np.where(z >= 0, 1.0 / (1.0 + np.exp(-z)), np.exp(z) / (1.0 + np.exp(z)))


def recurrent_loop_forward(h0, layers, w_gate, b_gate, t_max, eps=1e-6):
    h = np.asarray(h0, dtype=float).copy()
    w_gate = np.asarray(w_gate, dtype=float)
    B, D = h.shape

    states = np.zeros((B, t_max, D), dtype=float)
    lambdas = np.zeros((B, t_max), dtype=float)

    for step in range(t_max):
        for layer in layers:
            u = _rmsnorm(h, np.asarray(layer["norm_in"], dtype=float), eps=eps)
            gate = _silu(u @ np.asarray(layer["w_gate"], dtype=float))
            up = u @ np.asarray(layer["w_up"], dtype=float)
            ff = (gate * up) @ np.asarray(layer["w_down"], dtype=float)
            h = h + _rmsnorm(ff, np.asarray(layer["norm_out"], dtype=float), eps=eps)
        states[:, step, :] = h
        lambdas[:, step] = _sigmoid(h @ w_gate + float(b_gate))

    return states, lambdas
