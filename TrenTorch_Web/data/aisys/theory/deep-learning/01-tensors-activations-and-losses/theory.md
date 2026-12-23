# Tensors, Activations and Losses

A neural network is a chain of simple steps. This chapter covers three pieces every step uses: the tensor that holds the numbers, the activation function that bends them, and the loss that scores the final answer.

## Tensors: arrays with a shape and a dtype

A tensor is a block of numbers with a fixed shape. A 0-D tensor is one number. A 1-D tensor is a vector, a 2-D tensor is a matrix, and a 3-D tensor can hold a batch of sequences or a stack of images. Two properties decide speed and accuracy: the **shape** (how many entries sit along each axis) and the **dtype** (how each number is stored in memory).

The usual dtype for neural networks is float32, which uses 4 bytes per number. float64 uses 8 bytes and float16 uses 2 bytes. You can check this on a 1000 by 1000 matrix:

```python
import numpy as np

for dt in [np.float32, np.float64, np.float16]:
    a = np.zeros((1000, 1000), dtype=dt)
    print(dt.__name__, a.itemsize, "bytes per number,", a.nbytes, "bytes total")
```

The output is `float32 4 bytes per number, 4000000 bytes total`, then 8 bytes and 8000000 for float64, and 2 bytes and 2000000 for float16. Mixed precision training uses float16 storage to save memory.

_Practice:_ [Tensor Creation and Data Types](problem:dl-tensor-tensor-creation-dtype), [Tensor Properties: Shape, Dtype, Device](problem:dl-tensor-tensor-shape-dtype-device), [Reshape and Transpose](problem:dl-tensor-reshape-transpose), [Indexing and Slicing](problem:dl-tensor-indexing-slicing) and [Views, Broadcasting, and Vectorization](problem:dl-tensor-views-broadcasting-vectorization)

## Element-wise operations, broadcasting and matrix multiplication

An **element-wise** operation applies to each pair of matching entries. Adding two arrays of shape (3, 4) gives shape (3, 4).

When two shapes differ, **broadcasting** stretches the smaller one. Compare the shapes from the right. Each pair of sizes must be equal, or one of them must be 1. A missing leading axis counts as 1. So a column of shape (3, 1) plus a row of shape (1, 4) gives shape (3, 4):

```python
import numpy as np

col = np.array([[1], [2], [3]])          # shape (3, 1)
row = np.array([[10, 20, 30, 40]])       # shape (1, 4)
print((col + row).shape)                 # (3, 4)
print(col + row)
```

Broadcasting fails when two sizes differ and neither is 1. A (4, 5) array plus a (3, 5) array raises a shape error.

**Matrix multiplication** is different from element-wise `*`. For shapes (m, n) and (n, p), the result has shape (m, p), and each entry is a dot product: $C_{ij} = \sum_k A_{ik} B_{kj}$. Two 3000 by 3000 matrices need $3000^3 = 27{,}000{,}000{,}000$ multiplications, which is why GPUs exist.

A linear layer is one matrix multiply plus a bias. For input row $x$, weights $W$ and bias $b$, the output is $y = xW^\top + b$. Take $W = [[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]]$, $b = [0.5, -0.5]$, and $x = [1, 2, 3]$. The first output is $0.1 + 0.4 + 0.9 + 0.5 = 1.9$, and the second is $0.4 + 1.0 + 1.8 - 0.5 = 2.7$. The NumPy line `x @ W.T + b` gives `[[1.9 2.7]]`.

_Practice:_ [Element-wise Operations](problem:dl-tensor-elementwise-ops), [Broadcasting Rules](problem:dl-tensor-broadcasting-rules), [Matrix Multiplication (Matmul)](problem:dl-tensor-matmul), [Assemble Linear Layers and Attention](problem:dl-tensor-assemble-linear-layer-and-attention) and [Reduction Operations (Sum, Mean, Max)](problem:dl-tensor-reduction-ops)

## Activation functions: why networks need a bend

If every layer is only a matrix multiply, two layers collapse into one: $W_2(W_1 x) = (W_2 W_1) x$. An **activation function** is a fixed non-linear function applied to each number after the multiply. That bend lets the network learn curves.

The table gives each activation at five inputs.

| Function | x = -2  | x = -0.5 | x = 0 | x = 0.5 | x = 2  |
| -------- | ------- | -------- | ----- | ------- | ------ |
| ReLU     | 0       | 0        | 0     | 0.5     | 2      |
| Sigmoid  | 0.1192  | 0.3775   | 0.5   | 0.6225  | 0.8808 |
| Tanh     | -0.9640 | -0.4621  | 0     | 0.4621  | 0.9640 |
| GELU     | -0.0455 | -0.1543  | 0     | 0.3457  | 1.9545 |
| Swish    | -0.2384 | -0.1888  | 0     | 0.3112  | 1.7616 |

ReLU, $\max(0, x)$, is cheap and is a common default. Sigmoid squashes values into (0, 1). Tanh squashes into (-1, 1) and is centred at zero. GELU and Swish are smooth versions of ReLU that dip slightly below zero for negative inputs.

The slope matters for training. Sigmoid and tanh are **saturating**: for large $|x|$ their slope is close to zero, so little gradient flows back. Sigmoid's slope is 0.25 at zero and 0.105 at $x = 2$. Tanh's slope at $x = 2$ is $1 - \tanh^2(2) = 0.0707$. A ReLU neuron whose input stays negative gets zero slope forever. This is the **dead neuron** problem. Leaky ReLU fixes it with a small slope, such as $0.01x$, for negative inputs.

Softmax takes a whole vector of scores and returns probabilities that sum to 1. For scores $[2, 1, 0.1]$ it gives $[0.659, 0.2424, 0.0986]$. Computing $e^x$ directly can overflow. For scores $[1000, 1001]$, `np.exp(1000)` is `inf`. Subtracting the largest score first gives the same result:

```python
import numpy as np

z = np.array([1000.0, 1001.0])
s = z - z.max()                          # [-1, 0]
print(np.exp(s) / np.exp(s).sum())       # [0.26894142 0.73105858]
```

_Practice:_ [ReLU](problem:dl-activation-relu), [Sigmoid](problem:dl-activation-sigmoid), [Tanh](problem:dl-activation-tanh), [Softmax](problem:dl-activation-softmax), [GELU](problem:dl-activation-gelu), [Swish](problem:dl-activation-swish), [Leaky ReLU](problem:dl-activation-leaky-relu), [ELU](problem:dl-activation-elu) and [PReLU](problem:dl-activation-prelu)

The remaining variants are [Hard Sigmoid](problem:dl-activation-hard-sigmoid), [Hardtanh](problem:dl-activation-hardtanh), [Mish](problem:dl-activation-mish), [SELU](problem:dl-activation-selu), [Softplus](problem:dl-activation-softplus) and [Softsign](problem:dl-activation-softsign).

## Losses: one number to minimise

A **loss** turns the network's output and the true target into one number. Training lowers that number.

**Mean squared error (MSE)** is the standard loss for regression. It averages the squared gap between prediction and target. Take predictions $[2.5, 0, 2]$ and targets $[3, -0.5, 2]$. The squared errors are $0.25, 0.25, 0$, so the mean is $0.1667$. The gradient of the mean with respect to each prediction is $2(p - t)/n$, which gives $[-0.3333, 0.3333, 0]$. The division by $n$ must appear in the backward pass too.

**Cross-entropy** is the standard loss for classification. It is $-\log p_{\text{true}}$, where $p_{\text{true}}$ is the probability given to the correct class. With logits $[2, 1, 0.1]$ and true class 0, the loss is $0.417$. The gradient with respect to the logits is $\text{softmax}(z) - \text{one\_hot}(y) = [-0.341, 0.2424, 0.0986]$. Libraries compute this with a fused log-softmax, not a separate softmax followed by `log`.

**Binary cross-entropy** handles two classes: $-(y\log p + (1-y)\log(1-p))$. For $(p, y) = (0.9, 1)$ and $(0.2, 0)$ the losses are $0.1054$ and $0.2231$, with mean $0.1643$. A probability of exactly 0 gives $\log 0 = -\infty$, so the code clips $p$ to $[10^{-7}, 1 - 10^{-7}]$. That caps the loss at $16.12$.

**Focal loss** multiplies cross-entropy by $(1-p)^\gamma$, so easy examples count less. With $\gamma = 2$ and true-class probabilities 0.9, 0.5 and 0.1, cross-entropy gives 0.1054, 0.6931 and 2.3026. Focal loss gives 0.0011, 0.1733 and 1.8651. **Mixture density networks** predict a mixture of Gaussians instead of one value, and use the negative log of the mixture density as the loss.

_Practice:_ [MSE](problem:dl-core-mse-loss), [Cross-Entropy](problem:dl-core-cross-entropy-loss), [Binary Cross-Entropy](problem:dl-core-binary-cross-entropy-loss), [Focal Loss](problem:dl-losses-focal-loss) and [Mixture Density Network Loss](problem:dl-losses-mixture-density-network)

## Common mistakes

- **Using `*` where a matrix product is meant.** `A * B` multiplies matching entries. Use `A @ B` for a dot-product layer.
- **Assuming broadcasting always works.** Shapes (4, 5) and (3, 5) fail. Print `.shape` before you combine arrays.
- **Calling `exp` on raw scores.** Large scores overflow. Subtract the row maximum first.
- **Taking `log` of a softmax as a separate step.** It loses precision and can give `log(0)`. Use the fused cross-entropy.
- **Forgetting the $1/n$ in the MSE gradient.** Otherwise the gradient size changes with batch size.
- **Passing probabilities of exactly 0 or 1 to BCE.** The loss becomes infinite. Clip to a small epsilon.

## Check yourself

1. A tensor has shape (2, 3, 4) and dtype float32. How many bytes does it use, and how many would float16 use?
2. Can shapes (5, 1) and (1, 7) be broadcast together? If so, what is the result shape?
3. For a dense layer with input shape (32, 10) and weight shape (5, 10), what is the output shape of `x @ W.T`?
4. Why does sigmoid train more slowly than ReLU for inputs far from zero?
5. For logits $[0, 0]$ and true class 1, what is the cross-entropy loss?

<details class="answers">
<summary>Show answers</summary>

1. There are $2 \times 3 \times 4 = 24$ numbers. At 4 bytes each, float32 uses 96 bytes. At 2 bytes each, float16 uses 48 bytes.
2. Yes. The result has shape (5, 7), because each size of 1 stretches to match the other.
3. (32, 10) times (10, 5) gives (32, 5).
4. Sigmoid saturates: its slope is near zero for large $|x|$. At $x = 2$ the slope is 0.105, so little gradient flows back. ReLU has slope 1 for every positive input.
5. Both classes have probability 0.5, so the loss is $-\log 0.5 = 0.6931$. Equal logits give no preference.

</details>
