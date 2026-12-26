import numpy as np


def _sigmoid(z):
    return np.where(z >= 0, 1.0 / (1.0 + np.exp(-z)), np.exp(z) / (1.0 + np.exp(z)))


def _exit_pmf(lambdas):
    B, t_max = lambdas.shape
    pmf = np.zeros((B, t_max), dtype=float)
    survival = np.ones((B,), dtype=float)
    for t in range(t_max - 1):
        pmf[:, t] = lambdas[:, t] * survival
        survival = survival * (1.0 - lambdas[:, t])
    pmf[:, -1] = survival
    return pmf


def stage1_entropy_loss(step_losses, lambdas, beta=0.05):
    step_losses = np.asarray(step_losses, dtype=float)
    lambdas = np.asarray(lambdas, dtype=float)
    pmf = _exit_pmf(lambdas)

    expected_loss = np.sum(pmf * step_losses, axis=-1)
    safe_pmf = np.clip(pmf, 1e-12, 1.0)
    entropy = -np.sum(np.where(pmf > 0, pmf * np.log(safe_pmf), 0.0), axis=-1)
    return float(np.mean(expected_loss - float(beta) * entropy))


def stage2_adaptive_loss(step_losses, lambdas, k=50.0, gamma=0.005):
    step_losses = np.asarray(step_losses, dtype=float)
    lambdas = np.asarray(lambdas, dtype=float)

    imp = np.maximum(0.0, step_losses[:, :-1] - step_losses[:, 1:])
    w = _sigmoid(float(k) * (imp - float(gamma)))  # continuation target
    stop_target = 1.0 - w

    lam_tail = np.clip(lambdas[:, 1:], 1e-12, 1.0 - 1e-12)
    bce = -(stop_target * np.log(lam_tail) + w * np.log(1.0 - lam_tail))
    return float(np.mean(bce))
