# Linear Regression and Regularization

Linear regression predicts a number from a list of input features. Each feature gets a weight. The weighted values are added up, and a bias is added at the end. For one row with features $x_1, \dots, x_n$:

$$\hat{y} = w_1 x_1 + \dots + w_n x_n + b = x \cdot w + b$$

The weight says how strongly a feature moves the prediction. The bias is the prediction when every feature is zero. For a whole batch, stack the rows into a matrix $X$ and write $\hat{y} = Xw + b$. One matrix multiply computes every row at once. This is why vectorized code is shorter and much faster than a Python loop.

Plain linear regression can only draw straight lines. Polynomial features extend it. You add new input columns such as $x^2$ or $x_1 x_2$ before fitting, and the model stays linear in its weights.

_Practice:_ [Hypothesis Function](problem:linear-regression-hypothesis-function), [Polynomial features: expanding inputs before a linear model](problem:regularized-linear-models-polynomial-features)

## Measuring error with mean squared error

A model needs one number that says how wrong its guesses are. Mean squared error (MSE) is the average of the squared gaps between prediction and target:

$$\text{MSE} = \frac{1}{n}\sum_{i=1}^{n} (\hat{y}_i - y_i)^2$$

Squaring makes every error positive. It also punishes big misses hard: an error of 10 costs 100, while an error of 2 costs only 4. The squared curve is smooth everywhere, so gradient descent can settle into the bottom without jumping around.

_Practice:_ [Mean Squared Error Loss](problem:linear-regression-mse-loss)

## Finding the best weights with gradient descent

The gradient of the loss is the slope with respect to each parameter. It points uphill. Gradient descent steps the other way:

$$w \leftarrow w - \eta \, \frac{\partial L}{\partial w}$$

Here $\eta$ is the learning rate, the size of each step. For MSE over $N$ values:

$$\frac{\partial L}{\partial w} = \frac{2}{N} X^\top (\hat{y} - y), \qquad \frac{\partial L}{\partial b} = \frac{2}{N} \sum_i (\hat{y}_i - y_i)$$

Worked example. Take four points that lie exactly on the line $y = 2x + 1$: inputs $x = 1, 2, 3, 4$ and targets $y = 3, 5, 7, 9$. Start with $w = 0$ and $b = 0$. Every prediction is 0, so the MSE is 41. The gradient for $w$ is $-35$ and for $b$ it is $-12$. With a learning rate of 0.01, the new values are $w = 0.35$ and $b = 0.12$. Here is the code that runs those steps:

```python
import numpy as np

x = np.array([1.0, 2.0, 3.0, 4.0])
y = np.array([3.0, 5.0, 7.0, 9.0])

w, b = 0.0, 0.0
lr = 0.01
for step in range(3):
    err = (w * x + b) - y
    mse = np.mean(err ** 2)
    grad_w = (2 / len(x)) * np.sum(err * x)
    grad_b = (2 / len(x)) * np.sum(err)
    print(step, round(mse, 3), round(grad_w, 3), round(grad_b, 3))
    w = w - lr * grad_w
    b = b - lr * grad_b
```

The printed rows are the MSE and gradients before each step:

```text
0 41.0 -35.0 -12.0
1 28.453 -29.15 -10.01
2 19.747 -24.277 -8.352
```

The learning rate controls the speed. Too small and training takes very long. Too large and the loss can bounce or grow.

Mini-batch training updates from a shuffled slice of rows per step. Each update is cheaper and a little noisier.

_Practice:_ [Gradient of MSE with Respect to w and b](problem:linear-regression-mse-gradient), [One Gradient-Descent Update](problem:linear-regression-gd-step), [Full Linear Regression Training Loop](problem:linear-regression-training-loop), [Production Engineering: Mini-Batch Training](problem:linear-regression-production-mini-batch)

## The closed-form shortcut

The MSE surface is a single bowl with one bottom. So the best weights can be solved directly. Add a column of ones to $X$, so the bias becomes one more weight, and set the gradient to zero. The result is the normal equation:

$$\theta = (X^\top X)^{-1} X^\top y$$

On the four points above, this gives exactly $b = 1$ and $w = 2$. With many features, $X^\top X$ becomes expensive, and gradient descent is the better tool.

_Practice:_ [Linear Regression: closed form (Normal Equation)](problem:regularized-linear-models-normal-equation)

## Regularization: Ridge, Lasso and Elastic Net

When there are many features, or features that carry the same information, the fit can use large and fragile weights to hit the training points. Regularization adds a penalty on the size of the weights to the loss.

- **Ridge (L2)** adds $\alpha \sum_i w_i^2$. Every weight shrinks toward zero, but almost never reaches it exactly. The closed form is $\theta = (X^\top X + \alpha I)^{-1} X^\top y$. The matrix $X^\top X + \alpha I$ is always invertible when $\alpha > 0$.
- **Lasso (L1)** adds $\alpha \sum_i |w_i|$. The corner at zero pushes small weights to exactly zero, so Lasso selects features. It has no simple closed form, so coordinate descent is used.
- **Elastic Net** mixes both penalties with a ratio $r$. It keeps some sparsity and tends to keep correlated features together.

Worked example. Use the same four points and penalize only the weight $w$. With $\alpha = 1$ and the closed form above (the penalty added to the sum of squared errors, with a zero in the bias slot of $I$), the solution becomes $b \approx 1.83$ and $w \approx 1.67$. The weight shrinks from 2 toward 0. The bias rises to compensate. With $\alpha = 10$, the weight drops to about 0.67 and the bias rises to about 4.33.

_Practice:_ [Stretch: L2 Regularization (Ridge)](problem:linear-regression-ridge-gradient), [Ridge Regression (L2)](problem:regularized-linear-models-ridge-regression), [Ridge Regression From Scratch: Solving the Normal Equation by Hand](problem:regularized-linear-models-ridge-regression-gaussian-elimination), [Lasso Regression (L1), contrasted against Ridge](problem:regularized-linear-models-lasso-regression), [Elastic Net: combining L1 and L2 penalties](problem:regularized-linear-models-elastic-net)

## Robust losses: L1 and Huber

MSE is pulled hard by outliers, because one huge error gets squared. The absolute error, $\text{mean}(|\hat{y} - y|)$, grows only linearly, so outliers count less. Huber loss joins the two. Near zero it is squared, and beyond a threshold $\delta$ it is linear:

$$\text{huber}(e) = \begin{cases} \tfrac{1}{2} e^2 & |e| \le \delta \\ \delta\left(|e| - \tfrac{1}{2}\delta\right) & |e| > \delta \end{cases}$$

Worked example with $\delta = 1$. Suppose four predictions are perfect and one is off by 3. The errors are $[0, 0, 0, 0, 3]$. MSE gives $1.8$, the absolute error gives $0.6$, and Huber gives $0.5$.
_Practice:_ [Stretch: L1 Loss (MAE), contrasted against MSE](problem:linear-regression-l1-loss-mae), [Stretch: Huber Loss, quadratic near zero and linear far from it](problem:linear-regression-huber-loss)

## Train, validation and the generalization gap

Training loss measures fit on rows the model has already seen. A model can drive that number down by memorizing. Validation loss uses rows that were held out and never trained on. The generalization gap is the difference:

$$\text{gap} = \text{val\_loss} - \text{train\_loss}$$

Shuffle the rows with a fixed seed, then hold out a fraction, often 20 percent. A gap near zero is healthy. A large positive gap means the model learned the training rows, not the pattern.

Worked example. Training errors are $[0.1, -0.2, 0.1, 0.0]$, so the training MSE is $0.015$. Validation errors are $[1.0, -1.5]$, so the validation MSE is $1.625$. The gap is $1.61$, which is a clear sign of overfitting.

_Practice:_ [Generalization: train/val split and the generalization gap](problem:linear-regression-generalization-train-val-split)

## Common mistakes

- **Forgetting the bias.** Without a bias, the line must pass through the origin. Add a bias term.
- **Penalizing the bias in ridge.** Leave the bias out of the penalty. Only the weights get the $\alpha$ term.
- **Learning rate too large.** If the loss grows or jumps between steps, halve the learning rate and run again.
- **Reporting training loss as the result.** The training loss always looks better than reality. Report validation loss on held-out rows.

## Check yourself

1. For $x = [1, 2, 3]$ and $y = [2, 4, 6]$, with $w = 0$ and $b = 0$, what is the MSE?
2. Why can Lasso set a weight to exactly zero while Ridge almost never does?
3. Why is the bias left out of the ridge penalty?
4. A model has training loss 0.02 and validation loss 1.9. What does that suggest, and what would you check first?
5. When would you choose Huber loss over MSE?
6. Why do you shuffle the rows before the train and validation split?

<details class="answers">
<summary>Show answers</summary>

1. The predictions are 0, so the errors are $-2, -4, -6$. The squares sum to $56$, and $56 / 3 \approx 18.67$.
2. The absolute value penalty has a corner at zero, so the optimum often lands exactly on it. The squared penalty is smooth there, so weights shrink but stay nonzero.
3. The bias sets the baseline level of the prediction, not the effect of a feature. Penalizing it pulls every prediction toward zero for no good reason.
4. The model memorized the training rows. Check for too many features, too little data, or missing regularization.
5. When the data has outliers. Huber keeps the squared behavior for typical errors and limits the pull of very large ones.
6. Without shuffling, the validation set may hold only one kind of row, for example the last rows of a file sorted by date.

</details>
