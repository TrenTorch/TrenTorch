# Optimizers and Learning Rate

An **optimizer** decides how to change the weights after each gradient is known. The simplest rule is to subtract the gradient times a **learning rate**. Better optimizers keep memory of past gradients, or scale each weight's step on its own. A learning rate schedule then changes the step size over the run.

## Plain SGD and momentum

**Stochastic gradient descent (SGD)** updates each parameter by $\theta \leftarrow \theta - \eta g$, where $\eta$ is the learning rate and $g$ is the gradient on a random batch.

Take a parameter at 1.0, a gradient of 0.5, and $\eta = 0.1$. One SGD step gives $1.0 - 0.1 \times 0.5 = 0.95$.

Plain SGD zigzags on a valley that is steep in one direction and flat in another. **Momentum** keeps a velocity $v$ that blends past gradients:

$$v \leftarrow \mu v + g \qquad \theta \leftarrow \theta - \eta v$$

Here $\mu$ is usually 0.9. Use a constant gradient of 0.5 and the same $\eta = 0.1$:

```python
p, v, lr, mu = 1.0, 0.0, 0.1, 0.9
for step in range(3):
    v = mu * v + 0.5
    p = p - lr * v
    print(step + 1, round(v, 4), round(p, 4))
```

The output is `1 0.5 0.95`, then `2 0.95 0.855`, then `3 1.355 0.7195`. The velocity grows because every gradient points the same way, so the steps get longer.

**Nesterov momentum** looks ahead. It uses $v_{\text{new}} = \mu v + g$ and then steps by $\eta(g + \mu v_{\text{new}})$. With $\mu = 0.9$, $g = 0.5$, and $v = 0$, the first step is $\eta(0.5 + 0.9 \times 0.5) = 0.095$, so the parameter goes from 1.0 to 0.905.

_Practice:_ [SGD](problem:dl-training-sgd), [SGD + Momentum](problem:dl-training-sgd-momentum) and [Nesterov Momentum](problem:dl-training-nesterov-momentum)

## Adaptive steps: Adagrad, Adadelta and Adamax

A single learning rate is not ideal for every weight. A weight that always gets large gradients should take smaller steps. A weight with rare gradients should take bigger ones.

**Adagrad** keeps a running sum of squared gradients $G$ and divides by its square root. After one gradient of 0.5 the sum is $0.25$, so the step is $0.1 \times 0.5 / \sqrt{0.25} = 0.1$. A second gradient of 0.1 makes $G = 0.26$, and the step drops to $0.1 \times 0.1 / \sqrt{0.26} = 0.0196$. The problem is that $G$ only grows. After many steps the learning rate can shrink to almost nothing.

**Adadelta** fixes this by using an exponential average of squared gradients instead of a sum. With $\rho = 0.9$ and gradient 0.5, the average is $0.1 \times 0.25 = 0.025$.

**Adamax** replaces the root-mean-square with the largest recent gradient size $u = \max(\beta_2 u, |g|)$. With $\beta_1 = 0.9$, $\beta_2 = 0.999$, $\eta = 0.002$ and $g = 0.5$, the first moment is $m = 0.05$, $u = 0.5$, and the step is $0.002 \times 0.05 / 0.5 = 0.0002$. The full algorithm in the paper, and PyTorch, also divide $m$ by $1 - \beta_1^t$ as Adam does, which would make this first step $0.002$. The practice problem leaves that correction out, so follow the problem when you code it.

_Practice:_ [Adagrad](problem:dl-training-adagrad), [Adadelta](problem:dl-training-adadelta) and [Adamax](problem:dl-training-adamax)

## Adam, bias correction and AdamW

**Adam** keeps two averages. The first moment $m$ averages gradients, which gives direction. The second moment $v$ averages squared gradients, which gives scale:

$$m \leftarrow \beta_1 m + (1 - \beta_1) g \qquad v \leftarrow \beta_2 v + (1 - \beta_2) g^2$$

Both start at zero, so early values are too small. Correct this with $\hat m = m / (1 - \beta_1^t)$ and $\hat v = v / (1 - \beta_2^t)$, where $t$ counts steps from 1. At $t = 1$ with $g = 0.5$, the raw values are $m = 0.05$ and $v = 0.00025$. The corrected values are $\hat m = 0.5$ and $\hat v = 0.25$. The update divides $\hat m$ by $\sqrt{\hat v} + \epsilon$, which is $0.5 / 0.5 = 1$, so the first step is exactly $\eta$. Without the correction the ratio would be $0.05 / \sqrt{0.00025} = 3.16$, which is a much larger step than intended. At $t = 2$ with $g = 0.2$, the same formula gives a ratio of $0.8986$.

**AdamW** changes one thing. In Adam, adding an L2 penalty to the gradient means the penalty passes through the division by $\sqrt{\hat v}$, so weights with large gradients are shrunk less. AdamW subtracts the decay directly from the weight:

$$\theta \leftarrow \theta - \eta \lambda \theta \qquad\text{then}\qquad \theta \leftarrow \theta - \eta \frac{\hat m}{\sqrt{\hat v} + \epsilon}$$

With $\eta = 0.001$ and $\lambda = 0.01$, a weight of 1.0 becomes $0.99999$ from the decay alone. Every weight shrinks by the same fraction, whatever its gradient history. PyTorch's `torch.optim.AdamW` uses this rule.

_Practice:_ [Adam: Bias Correction](problem:dl-training-adam-bias-correction), [Adam: Update Rule](problem:dl-training-adam-full-update) and [AdamW: decoupled weight decay](problem:dl-training-adamw-decoupled-weight-decay)

**Muon** is a newer rule for two-dimensional weight matrices. It pushes the momentum matrix's singular values toward 1, so every direction moves by a similar amount. See [Muon](problem:dl-training-muon).

## Learning rate schedules

A fixed learning rate is rarely best for a whole run. Large models use a **warmup** at the start, then a decay. At step 0 the gradients are noisy and Adam's averages are still small, so a full-size step can damage the weights. Warmup ramps the rate from 0 to its peak. Linear warmup is $\eta_t = \eta_{\max} \cdot t / T_w$.

After warmup, **cosine decay** lowers the rate along half a cosine wave:

$$\eta_t = \eta_{\min} + \tfrac{1}{2}(\eta_{\max} - \eta_{\min})\left(1 + \cos\left(\pi \cdot \tfrac{t - T_w}{T - T_w}\right)\right)$$

With $\eta_{\max} = 0.1$, $\eta_{\min} = 0$, $T_w = 2$, and $T = 10$, the rate goes $0, 0.05, 0.1$ at steps 0, 1, 2. It then falls to $0.0962$ at step 3, $0.0854$ at step 4, and $0.00381$ at step 9. It reaches 0 at step 10.

**OneCycleLR** uses one rise and one long fall. With $\eta_{\max} = 0.1$, `div_factor` 25, `final_div_factor` $10^4$ and `pct_start` 0.3, the run starts at $0.004$, rises to $0.1$ at 30% of training, and falls to $4 \times 10^{-7}$ at the end. The one-cycle policy comes from Leslie Smith's super-convergence work.

_Practice:_ [Warmup & Cosine Decay](problem:dl-training-lr-warmup-cosine-decay) and [OneCycleLR](problem:dl-training-onecyclelr)

## Gradient clipping

A single bad batch can produce a huge gradient. One huge step can send the weights far away, and the loss may jump to `nan`. **Gradient clipping** measures the global norm of all gradients together and, if the norm exceeds a limit, scales every gradient by the same factor.

Take two gradients $[3, 4]$. Their global norm is $\sqrt{9 + 16} = 5$. With `max_norm = 1`, the factor is $1 / 5 = 0.2$, and the clipped gradients are $[0.6, 0.8]$. The direction is kept and the length is now 1. Clipping each gradient on its own would change the direction, which is why the norm is taken over all of them together. PyTorch provides this as `torch.nn.utils.clip_grad_norm_`.

_Practice:_ [Gradient Clipping](problem:dl-training-gradient-clipping)

## Common mistakes

- **Using `=` for the velocity or the moment averages.** These must be updated with the blend formula. Overwriting them throws away the history that momentum and Adam depend on.
- **Skipping bias correction in Adam.** Early steps become too large. Divide $m$ by $1 - \beta_1^t$ and $v$ by $1 - \beta_2^t$.
- **Adding weight decay to the gradient in Adam.** The decay then gets divided by $\sqrt{\hat v}$. Use AdamW, which applies decay to the weight directly.
- **Starting at the peak learning rate.** Add warmup. Without it, Adam's second-moment estimate is too small on the first steps and the update can explode.
- **Clipping each tensor separately.** This changes the direction of the overall gradient. Clip by the global norm, using one factor for every tensor.

## Check yourself

1. With $\eta = 0.1$, $\mu = 0.9$, and a constant gradient 0.5, what is the velocity after two steps?
2. Why does Adam's first step equal the learning rate, when $g = 0.5$?
3. In AdamW, why does shrinking the weight by $\eta\lambda\theta$ behave differently from adding $\lambda \theta$ to the gradient?
4. With warmup over 2 steps and a peak of 0.1, what is the learning rate at step 1?
5. Two gradients are $[6, 8]$. With `max_norm = 5`, what are the clipped gradients?

<details class="answers">
<summary>Show answers</summary>

1. After step 1 the velocity is 0.5. After step 2 it is $0.9 \times 0.5 + 0.5 = 0.95$.
2. At $t = 1$, $\hat m = g = 0.5$ and $\hat v = g^2 = 0.25$, so $\hat m / \sqrt{\hat v} = 1$. The step is $\eta \times 1$.
3. In Adam, a gradient term is divided by $\sqrt{\hat v}$, so the penalty's effect depends on the weight's gradient history. A direct decay $\eta\lambda\theta$ shrinks every weight by the same fraction.
4. Warmup is linear, $0.1 \times 1 / 2 = 0.05$.
5. The global norm is 10. The factor is $5 / 10 = 0.5$, so the result is $[3, 4]$.

</details>
