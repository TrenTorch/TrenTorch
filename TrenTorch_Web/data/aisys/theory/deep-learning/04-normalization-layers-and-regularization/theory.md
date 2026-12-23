# Normalization, Layers and Regularization

This chapter covers the building blocks that sit between the raw matrix math and the training loop. You will see how a linear layer is written and differentiated, how dropout and initialization keep signals in a good range, how a model is packaged into a `Module`, and how regularization stops a model from memorizing its training set.

## Normalization: rescaling activations

A **normalization** layer shifts and scales activations so they have a mean near 0 and a variance near 1. This keeps values in a range where the next layer learns well. Given a group of values $x$, the output is

$$\hat x = \frac{x - \mu}{\sqrt{\sigma^2 + \epsilon}} \qquad y = \gamma \hat x + \beta$$

The small $\epsilon$ (usually $10^{-5}$) prevents division by zero. The learnable $\gamma$ and $\beta$ let the layer undo the normalization if that helps.

The three kinds in this track differ only in which values share one mean and variance. **Group normalization** splits the channels into groups and normalizes within each group, for each sample. It does not depend on batch size. Take four channel values $[1, 2, 3, 7]$ split into two groups of two. Group one $[1, 2]$ has mean 1.5 and variance 0.25, so it becomes $[-1, 1]$. Group two $[3, 7]$ becomes $[-1, 1]$ as well. **Instance normalization** normalizes each channel of each sample across its spatial positions. For one channel $[1, 2, 3]$ the mean is 2 and the variance is $2/3$, giving $[-1.2247, 0, 1.2247]$. This is common in style transfer. **Local response normalization** divides each activation by a sum of squares from neighbouring channels. It was used in early CNNs and is now mostly replaced.

_Practice:_ [Group Normalization](problem:dl-training-group-norm), [Instance Normalization](problem:dl-training-instance-norm) and [Local Response Normalization](problem:dl-training-local-response-norm)

## The linear layer: forward and backward

A **linear layer** holds a weight matrix $W$ and a bias vector $b$. For a batch $X$ with one row per sample, the forward pass is

$$Y = X W^\top + b$$

Take $X = [[1, 2], [3, 4]]$ and $W = [[0.5, -1], [2, 0], [1, 1]]$, with $b = [0.1, 0.2, 0.3]$. The first output is $0.5 \cdot 1 + (-1) \cdot 2 + 0.1 = -1.4$. Full output: $[[-1.4, 2.2, 3.3], [-2.4, 6.2, 7.3]]$.

The backward pass takes the gradient $G = \partial L / \partial Y$ from the layer above and returns three gradients:

$$\text{grad\_x} = G\,W \qquad \text{grad\_W} = G^\top X \qquad \text{grad\_b} = \sum_{\text{batch}} G$$

With $G$ all ones, the code below gives $\text{grad\_x} = [[3.5, 0], [3.5, 0]]$, $\text{grad\_W}$ with each row $[4, 6]$, and $\text{grad\_b} = [2, 2, 2]$. Check the shapes: $G$ is (2, 3), so $G W$ is (2, 2), the shape of $X$.

```python
import numpy as np

X = np.array([[1.0, 2.0], [3.0, 4.0]])
W = np.array([[0.5, -1.0], [2.0, 0.0], [1.0, 1.0]])
Y = X @ W.T + np.array([0.1, 0.2, 0.3])
G = np.ones_like(Y)
print(Y.tolist())                        # [[-1.4, 2.2, 3.3], [-2.4, 6.2, 7.3]]
print((G @ W).tolist())                  # grad_x
print((G.T @ X).tolist())                # grad_W
print(G.sum(axis=0).tolist())            # grad_b
```

_Practice:_ [Linear Forward](problem:dl-training-linear-forward) and [Linear Backward](problem:dl-training-linear-backward)

## Dropout: random switching-off during training

Networks can learn to depend on a few neurons acting together. **Dropout** breaks this by zeroing each activation with probability $p$ on every training step. The survivors are scaled by $1/(1-p)$, so the expected total stays the same:

$$y = \frac{x \cdot \text{mask}}{1 - p}$$

With $p = 0.5$, input $[2, 4, 6, 8]$, and mask $[1, 0, 1, 1]$, the output is $[4, 0, 12, 16]$. The gradient is the same mask and scale applied to the upstream gradient. At test time dropout is switched off and nothing is scaled. Scaling during training (called "inverted dropout") means no change is needed at test time. PyTorch's `nn.Dropout` works this way.

_Practice:_ [Dropout](problem:dl-training-dropout)

## Weight initialization: keeping the signal the right size

Before training starts, the weights set how large each layer's output is. If every layer multiplies the size by 1.1, after 50 layers the signal is about 117 times bigger. If every layer multiplies by 0.9, it shrinks to about 0.005. Good initialization picks a weight scale so the variance stays about the same from layer to layer.

Two standard schemes are:

- **Xavier (Glorot)**: $\text{std} = \sqrt{2 / (\text{fan\_in} + \text{fan\_out})}$. Used for layers with no ReLU.
- **He (Kaiming)**: $\text{std} = \sqrt{2 / \text{fan\_in}}$. Used before ReLU, because ReLU zeroes half the signal.

For a layer with $\text{fan\_in} = 256$ and $\text{fan\_out} = 128$, Xavier's uniform bound is $\sqrt{6 / 384} = 0.125$. He's uniform bound is $\sqrt{6 / 256} = 0.1531$. Sampling 256 by 4000 weights with He's std gives an empirical variance of $0.00782$, against a target of $2/256 = 0.00781$. The sample matches the target.

_Practice:_ [Weight Initialization](problem:dl-training-weight-initialization)

## Modules and Sequential containers

A real network nests layers inside layers. An optimizer, however, wants one flat list of parameters. A **Module** base class solves this. Each module registers its own parameters and its child modules. Its `parameters()` method returns its own parameters, followed by the parameters of every child, found recursively. A `Sequential` container is a module that runs its children one after another. It collects parameters the same way.

A two-layer MNIST-sized model, `Sequential(Linear(784, 128), Linear(128, 10))`, has $784 \cdot 128 + 128 = 100{,}480$ weights and biases in the first layer, and $128 \cdot 10 + 10 = 1{,}290$ in the second. The total is 101,770 parameters.

A **LazyLinear** layer does not need `in_features` up front. It reads the input size the first time data passes through, creates the weights then, and reuses them on later calls. A layer with 10 outputs fed 784 inputs ends up with $784 \cdot 10 + 10 = 7{,}850$ parameters.

_Practice:_ [Module Base Class](problem:dl-training-module-base-class), [Sequential Container](problem:dl-training-sequential-container) and [LazyLinear](problem:dl-training-lazylinear)

## Regularization: stopping memorization

Regularization limits overfitting, where a model scores well on training data and poorly on new data.

**Early stopping** watches validation loss after each epoch. It keeps the best checkpoint and stops once the loss has not improved for `patience` epochs. Take validation losses $[1.0, 0.8, 0.7, 0.71, 0.72, 0.73]$ with `patience = 2`. The best value is 0.7 at epoch 3. Epochs 4 and 5 do not improve, so training stops at epoch 5 and returns the epoch 3 weights. A `min_delta` threshold stops tiny noisy gains from resetting the counter. Save the state with `copy.deepcopy`, or the saved tensors keep changing as training continues.

**Data augmentation** creates new training examples by changing inputs in ways that keep the label. Flipping a 2 by 3 image $[[1, 2, 3], [4, 5, 6]]$ left to right gives $[[3, 2, 1], [6, 5, 4]]$, and it is still the same object. The rule is that the label must not change.

**Label smoothing** softens the one-hot target. With $\epsilon = 0.1$ and three classes, the target $[1, 0, 0]$ becomes $y_i(1 - \epsilon) + \epsilon / K$, which gives $[0.9333, 0.0333, 0.0333]$. The model is no longer pushed toward logits of infinite size, so it is less overconfident.

_Practice:_ [Early Stopping](problem:dl-training-early-stopping), [Data Augmentation](problem:dl-training-data-augmentation) and [Label Smoothing](problem:dl-training-label-smoothing)

## Common mistakes

- **Normalizing with the wrong axis.** Group, instance and batch norm reduce over different axes. Print the shape after normalizing and check that each group has mean 0.
- **Forgetting the transpose in the linear layer.** The weight has shape (out, in), so the forward pass uses $X W^\top$. Check shapes before the multiply.
- **Dropping the $1/(1-p)$ scale.** Without it, the expected activation shrinks during training, and the test-time scale no longer matches.
- **Using a standard init before ReLU.** Xavier underestimates the variance after ReLU. Use He for ReLU networks.
- **Saving only a reference to `state_dict()`.** The saved tensors keep changing. Deep-copy the state before storing it.
- **Augmenting with a label-changing transform.** Rotating a handwritten "6" by 180 degrees makes it look like a "9". Choose transforms that keep the label.

## Check yourself

1. A group with values $[2, 4]$ is normalized with $\epsilon = 0$. What are the outputs?
2. For a linear layer with $X$ of shape (8, 5) and $W$ of shape (3, 5), what is the output shape?
3. Dropout with $p = 0.25$ keeps an activation of 3. What value is output?
4. Compute the He uniform bound for $\text{fan\_in} = 64$.
5. Validation losses are $[0.5, 0.4, 0.45, 0.46]$ with `patience = 2`. At which epoch does training stop, and which epoch's weights are kept?

<details class="answers">
<summary>Show answers</summary>

1. The mean is 3 and the variance is 1. The outputs are $[-1, 1]$.
2. $X W^\top$ is (8, 5) times (5, 3), which gives (8, 3).
3. $3 / (1 - 0.25) = 4$.
4. $\sqrt{6 / 64} = 0.3062$.
5. Training stops at epoch 4, since epochs 3 and 4 do not improve on 0.4. The weights from epoch 2 are kept.

</details>
