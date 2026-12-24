# Linear Classifiers: Logistic, SVM and Perceptron

A linear classifier computes a score, $z = x \cdot w + b$, and checks which side of a line or plane the input falls on. The methods here share that score. They differ in how they turn it into an answer and how they measure mistakes.

## Scores, sigmoid and thresholds

A linear score can be any real number. A binary label needs a number between 0 and 1 that reads as confidence in class 1. The sigmoid does this:

$$\sigma(z) = \frac{1}{1 + e^{-z}}$$

Large negative scores map close to 0, large positive scores map close to 1, and a score of 0 maps to exactly 0.5. Worked example: $\sigma(0) = 0.5$, $\sigma(2) \approx 0.881$, and $\sigma(-2) \approx 0.119$.

To get a hard label, predict 1 when the probability is at least a threshold, usually 0.5. The comparison uses $\ge$, so a value exactly on the threshold counts as class 1.

_Practice:_ [Sigmoid Function](problem:classification-sigmoid), [Decision Boundary / Thresholding](problem:classification-decision-boundary)

## Measuring mistakes: binary cross-entropy

Binary cross-entropy (BCE) scores each probability by the probability it gave the true label:

$$\text{BCE} = -\frac{1}{n}\sum_i \left[y_i \log p_i + (1 - y_i)\log(1 - p_i)\right]$$

A confident correct guess is cheap, and a confident wrong guess is expensive. With $p = 0.8$, a true label of 1 costs $-\log 0.8 \approx 0.223$. A true label of 0 costs $-\log 0.2 \approx 1.609$.

The gradient of BCE with respect to the weights has a simple form. The error is $p - y$, and the gradient is the average of error times input:

$$\frac{\partial \text{BCE}}{\partial w} = \frac{1}{n} X^\top (p - y)$$

Worked example. Four rows, $X = [[1, 2], [2, 0.5], [0.5, 1.5], [3, 1]]$, labels $y = [1, 0, 1, 0]$, and $w = 0$, $b = 0$. Every $p$ is 0.5, so the errors are $[-0.5, 0.5, -0.5, 0.5]$. The gradient is $[0.4375, -0.25]$, and the bias gradient is 0. One step with learning rate 0.5 gives $w = [-0.219, 0.125]$. The loss falls from $0.693$ to $0.580$.

Computing the sigmoid first can round a score of 800 to exactly 1.0, and then $\log(1 - p)$ is $-\infty$. Libraries compute the loss from the score $z$ instead, using $\max(z, 0) - zy + \log(1 + e^{-|z|})$. For $z = 800$ and $y = 1$, that gives exactly 0.

With 99 rows of class 0, a model that always says 0 looks good. Weighted BCE multiplies each class's loss by a chosen weight, so mistakes on the rare class count more.

_Practice:_ [Binary Cross-Entropy Loss](problem:classification-bce-loss), [Gradient of BCE](problem:classification-bce-gradient), [Stretch: Class Imbalance Handling](problem:classification-weighted-bce), [Production Engineering: Fused, Numerically-Stable Loss](problem:classification-production-bce-with-logits)

## Training a logistic classifier

Logistic regression is a linear score through a sigmoid, trained with BCE from zero weights. Each pass makes one update:

$$w \leftarrow w - \eta \cdot \frac{1}{n} X^\top (p - y)$$

Repeat this for a fixed number of epochs. In production, watch the inputs. If new data drifts from the training data, the probabilities can be wrong even when the code is correct. The population stability index compares how values fall into bins in training and serving data.

_Practice:_ [Full Training Loop](problem:classification-training-loop), [Production Engineering: detecting train/serve distribution shift](problem:classification-distribution-shift-detection)

## Many classes: softmax, log-softmax and one-vs-rest

For more than two classes, softmax turns $K$ scores into probabilities that add to 1:

$$P_k = \frac{e^{z_k}}{\sum_j e^{z_j}}$$

Worked example. Logits $[2, 1, 0.1]$ give probabilities $[0.659, 0.242, 0.099]$. If the true class is 0, the categorical cross-entropy is $-\log 0.659 \approx 0.417$.

Computing $\log$ of a softmax output can lose precision when a probability is tiny. Work in log space instead. The log-softmax is $z_i - \log \sum_j e^{z_j}$, and it gives $-0.417$ for the first class directly. PyTorch's cross-entropy loss fuses these two steps, which is why it expects raw logits.

An alternative is one-vs-rest. Train one binary classifier per class, where the label is 1 for that class and 0 for all others. Predict with the class whose classifier is most confident. Softmax trains one model whose class probabilities compete. One-vs-rest trains independent models. Linear discriminant analysis (LDA) is a third option. It models each class as a Gaussian cloud and still gives a linear boundary.

_Practice:_ [Stretch: Softmax + Categorical Cross-Entropy](problem:classification-softmax-cce), [LogSoftmax + NLLLoss: the two pieces CrossEntropyLoss actually fuses](problem:classification-logsoftmax-nllloss), [Multiclass via One-vs-Rest, contrasted against Softmax](problem:classification-one-vs-rest), [Linear Discriminant Analysis (LDA)](problem:classification-lda)

## The perceptron and margins

The perceptron is the oldest linear classifier. It predicts 1 when $w \cdot x + b > 0$. After each mistake it moves the boundary toward the missed point:

$$w \leftarrow w + \eta (y - \hat{y}) x, \qquad b \leftarrow b + \eta (y - \hat{y})$$

If the classes can be split by a straight line, this stops after a finite number of mistakes. Worked example: the AND function, with inputs $(0,0), (0,1), (1,0), (1,1)$ and labels $0, 0, 0, 1$. Starting from zero weights, the loop finishes after six passes with no mistakes. The weights are $w = [2, 1]$ and $b = -2$. XOR is not linearly separable, so the perceptron never settles on it.

A support vector machine (SVM) asks a sharper question. Among all separating lines, which one leaves the widest gap, or margin, to the nearest points? The hinge loss $\max(0, 1 - y\, s)$, with labels $y \in \{-1, +1\}$, charges nothing for a point that clears a margin of 1. Hinge loss with score 0.3 for label +1 costs $0.7$. A score of 1.5 costs 0. Hinge loss plus an L2 penalty on $w$ trains a linear SVM by gradient descent. The dual form uses one variable $\alpha_i$ per point. Only points with $\alpha_i > 0$, the support vectors, matter.

_Practice:_ [Perceptron learning rule](problem:perceptron-perceptron-learning-rule), [Hinge loss](problem:support-vector-machines-hinge-loss), [Margin maximization intuition](problem:support-vector-machines-margin-maximization), [Linear SVM via gradient descent on hinge loss](problem:support-vector-machines-linear-svm-gradient-descent), [The SVM dual objective](problem:svm-dual-objective)

## Kernels and the regression tube

A linear boundary is not always enough. A kernel replaces the dot product with a similarity function, so the boundary can bend. Four common choices:

- **Linear:** $k(x, y) = x \cdot y$. Worked example: $x = (1, 2)$ and $y = (3, 4)$ give 11.
- **Polynomial:** $k(x, y) = (\gamma\, x \cdot y + c)^d$. With $d = 2$, $\gamma = 1$, $c = 1$, the value is $(11 + 1)^2 = 144$.
- **RBF:** $k(x, y) = \exp(-\gamma \|x - y\|^2)$. For $(0,0)$ and $(1,1)$ with $\gamma = 0.5$, the value is $\exp(-1) \approx 0.368$. Large $\gamma$ gives narrow bumps.
- **Sigmoid:** $k(x, y) = \tanh(\gamma\, x \cdot y + c)$. With $\gamma = 0.1$ and $c = 0$, the value is $\tanh(1.1) \approx 0.800$.

Pegasos trains kernel SVMs stochastically, updating on margin violations.

The same margin idea works for regression. The epsilon-insensitive loss $\max(0, |\hat{y} - y| - \epsilon)$ ignores errors inside a tube of width $\epsilon$. For a residual of 0.5 and $\epsilon = 0.1$, the loss is $0.4$. A residual of 0.05 costs nothing.

_Practice:_ [Linear kernel](problem:support-vector-machines-linear-kernel), [Polynomial kernel](problem:support-vector-machines-polynomial-kernel), [RBF kernel](problem:support-vector-machines-rbf-kernel), [Sigmoid kernel](problem:support-vector-machines-sigmoid-kernel), [Kernel SVM with Pegasos](problem:support-vector-machines-kernel-pegasos), [Epsilon-insensitive loss](problem:support-vector-machines-epsilon-insensitive-loss), [Support vector regression via gradient descent](problem:support-vector-machines-svr-gradient-descent)

## Common mistakes

- **Feeding probabilities to a loss that expects logits.** PyTorch's `CrossEntropyLoss` and `BCEWithLogitsLoss` take raw scores. Applying sigmoid or softmax first applies it twice.
- **Using 0 and 1 labels in hinge loss.** Hinge loss needs labels of $-1$ and $+1$. With 0 and 1, the loss is wrong and the model learns badly.
- **Choosing a threshold on the training data.** Pick the threshold on validation data, then keep it fixed for the test set.
- **Using a huge gamma in RBF.** Very narrow bumps match the training points and miss new ones. Tune gamma with validation data.

## Check yourself

1. What is $\sigma(0)$, and what does a score of 0 mean for the predicted class?
2. Why does the BCE gradient equal $X^\top(p - y)$ with no factor of 2?
3. A perceptron never finishes an epoch with zero mistakes. What does that tell you about the data?
4. A hinge-loss point has score 1.5 and label +1. What is its loss, and why?
5. Why is log-softmax safer than taking the log of softmax output?
6. Which kernel would you try first for a curved boundary, and which parameter controls its width?

<details class="answers">
<summary>Show answers</summary>

1. $\sigma(0) = 0.5$. A score of 0 is exactly on the boundary, so the probabilities are split evenly.
2. The sigmoid's slope cancels the division inside the log terms, leaving $p - y$.
3. The data is not linearly separable, as with XOR. The perceptron only settles when a straight line separates the classes.
4. Its loss is 0. The hinge loss is $\max(0, 1 - 1 \cdot 1.5) = 0$, because the point is past the margin of 1.
5. Log-softmax works in log space and avoids forming tiny probabilities that round to zero before the log is taken.
6. The RBF kernel. Its parameter $\gamma$ sets the width. Larger $\gamma$ means narrower bumps and a more wiggly boundary.

</details>
