import numpy as np

PATTERNS = {
    ("conv", "bn", "relu"): "conv_bn_relu",
    ("conv", "bn"): "conv_bn",
    ("conv", "relu"): "conv_relu",
    ("linear", "relu"): "linear_relu",
}


def fuse_layers(layers, patterns=PATTERNS):
    lengths = sorted({len(p) for p in patterns}, reverse=True)
    out = []
    i = 0
    while i < len(layers):
        for length in lengths:
            fused = patterns.get(tuple(layers[i:i + length]))
            if fused is not None:
                out.append(fused)
                i += length
                break
        else:
            out.append(layers[i])
            i += 1
    return out


def fold_batchnorm(W, b, gamma, beta, mean, var, eps=1e-5):
    scale = gamma / np.sqrt(var + eps)
    return W * scale[:, None], (b - mean) * scale + beta
