import numpy as np


def stage1_entropy_loss(step_losses, lambdas, beta=0.05):
    """
    Compute Stage I expected loss minus beta * Shannon entropy over exit PMF.

    Args:
        step_losses: array of shape (B, T_max)
        lambdas: array of shape (B, T_max)
        beta: entropy regularization coefficient

    Returns:
        float: mean Stage I loss across batch
    """
    # TODO: Compute survival PMF, expected cross-entropy, and subtract beta * H(pmf).
    pass


def stage2_adaptive_loss(step_losses, lambdas, k=50.0, gamma=0.005):
    """
    Compute Stage II adaptive gate BCE loss over marginal step improvements.

    Args:
        step_losses: array of shape (B, T_max)
        lambdas: array of shape (B, T_max)
        k: sigmoid sharpness parameter (default 50.0)
        gamma: minimum useful improvement threshold (default 0.005)

    Returns:
        float: mean binary cross-entropy loss over steps t=2..T_max
    """
    # TODO: Compute marginal improvement I^(t), continuation target w^(t), and BCE against lambdas[:, 1:].
    pass
