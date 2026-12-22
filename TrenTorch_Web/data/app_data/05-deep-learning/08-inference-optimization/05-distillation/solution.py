import numpy as np


def softmax(logits, T=1.0):
    z = logits / T
    z = z - z.max(axis=1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)


def kl_divergence(p, q):
    safe_p = np.where(p > 0, p, 1.0)
    terms = np.where(p > 0, p * (np.log(safe_p) - np.log(q)), 0.0)
    return float(terms.sum(axis=1).mean())


def cross_entropy(logits, labels):
    z = logits - logits.max(axis=1, keepdims=True)
    log_softmax = z - np.log(np.exp(z).sum(axis=1, keepdims=True))
    return float(-log_softmax[np.arange(len(labels)), labels].mean())


def solve(student, teacher, labels, T=2.0, alpha=0.5):
    soft = kl_divergence(softmax(teacher, T), softmax(student, T))
    return alpha * T ** 2 * soft + (1 - alpha) * cross_entropy(student, labels)
