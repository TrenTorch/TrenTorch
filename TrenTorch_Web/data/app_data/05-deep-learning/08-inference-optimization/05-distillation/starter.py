import numpy as np


def softmax(logits: np.ndarray, T: float = 1.0) -> np.ndarray:
    """Row-wise softmax of logits / T, numerically stable."""
    # TODO
    pass


def kl_divergence(p: np.ndarray, q: np.ndarray) -> float:
    """Mean over rows of sum(p * (log p - log q)), with 0 * log(0) = 0."""
    # TODO
    pass


def cross_entropy(logits: np.ndarray, labels: np.ndarray) -> float:
    """Mean of -log softmax(logits)[i, labels[i]]."""
    # TODO
    pass


def solve(student: np.ndarray, teacher: np.ndarray, labels: np.ndarray, T: float = 2.0, alpha: float = 0.5) -> float:
    """alpha * T**2 * KL(teacher_T || student_T) + (1 - alpha) * CE(student, labels)."""
    # TODO
    pass
