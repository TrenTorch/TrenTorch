import numpy as np

PATTERNS = {
    ("conv", "bn", "relu"): "conv_bn_relu",
    ("conv", "bn"): "conv_bn",
    ("conv", "relu"): "conv_relu",
    ("linear", "relu"): "linear_relu",
}


def fuse_layers(layers: list, patterns: dict = PATTERNS) -> list:
    """
    A new list of layer names. At each position replace the longest matching
    pattern by its fused name and continue after it; keep other layers.
    """
    # TODO
    pass


def fold_batchnorm(W, b, gamma, beta, mean, var, eps=1e-5):
    """
    scale = gamma / sqrt(var + eps)
    W_folded = W * scale[:, None]
    b_folded = (b - mean) * scale + beta
    Returns (W_folded, b_folded).
    """
    # TODO
    pass
