---
name: inference-trt-optimization
title: 'TensorRT Optimization'
tags: [inference]
difficulty: Advanced
---

## Statement

### The problem

Inference optimizers such as TensorRT rewrite a trained network before running it. Two of their main tricks are:

1. **Layer fusion:** a group of layers that always run together, such as `conv` followed by `bn` (batch normalization) and `relu`, becomes **one** kernel, so the intermediate results are never written to memory.
2. **Constant folding:** at inference time batch normalization has fixed statistics, so it is just a per-channel scale and shift. It can be **folded into the weights of the layer before it**, which then costs nothing at all.

Implement two functions. The signatures are already in the editor. `PATTERNS` is given in the starter, and maps a tuple of layer names to the fused name:

`("conv", "bn", "relu") -> "conv_bn_relu"`, `("conv", "bn") -> "conv_bn"`, `("conv", "relu") -> "conv_relu"`, `("linear", "relu") -> "linear_relu"`.

- `fuse_layers(layers, patterns=PATTERNS)` returns a new list of layer names. Scan from the left; at each position replace the **longest** pattern that matches the layers starting there with its fused name, and continue after it. A layer that starts no pattern is kept as it is.
- `fold_batchnorm(W, b, gamma, beta, mean, var, eps=1e-5)` folds a batch normalization that follows a layer `y = W @ x + b` (`W` has one row per output channel). The batch norm computes `gamma * (y - mean) / sqrt(var + eps) + beta` per channel. Return `(W_folded, b_folded)` so that `W_folded @ x + b_folded` equals the batch norm of `W @ x + b`:
  `scale = gamma / sqrt(var + eps)`, `W_folded = W * scale[:, None]`, `b_folded = (b - mean) * scale + beta`.

### Example

```python
fuse_layers(["conv", "bn", "relu", "conv", "relu", "pool", "linear", "relu"])
# ["conv_bn_relu", "conv_relu", "pool", "linear_relu"]
fuse_layers(["bn", "relu"])        # ["bn", "relu"]: no pattern starts with bn
```

### Constraints

- Up to `10**5` layers. The inputs are not modified. Arrays are NumPy arrays: `W` is `(out, in)` and the others are `(out,)`.
- Patterns have 2 to 4 names.

### Hints

<details>
<summary>Hint 1</summary>

At position `i`, try the pattern lengths from the longest to the shortest and compare `tuple(layers[i:i + length])` with the keys of `patterns`.

</details>

<details>
<summary>Hint 2</summary>

`W * scale[:, None]` multiplies each **row** (output channel) by its own scale.

</details>

## Theory

### The simple version

A relay race where each runner puts the baton down and the next picks it up. Fusing layers is teaching one runner the whole route, so the baton never touches the ground.

### Key principles

- A fused kernel reads its input once and writes its output once, instead of once per layer (see the kernel fusion questions). This matters most for memory-bound layers like `bn` and `relu`.
- Batch normalization uses running statistics at inference time, so it is an **affine** map per channel, and the product of two affine maps is affine: it can be absorbed into the layer's weights and bias. The `bn` layer disappears.
- Folding changes the numbers by tiny floating point differences only.
- Other optimizer steps: choosing the fastest kernel for each layer on the actual GPU, lowering precision (`fp16`, `int8`), and removing layers that do nothing (dropout at inference).
- ONNX Runtime, TVM and `torch.compile` apply the same ideas.

## Explanation

`fuse_layers` walks the list; at each position it tries the longest patterns first, and when one matches it emits the fused name and skips past the layers it covered. `fold_batchnorm` computes the per-channel `scale` from `gamma`, `var` and `eps`, multiplies each row of `W` by its scale, and combines the old bias, the mean and `beta` into the new bias.
