# Instance-Based, Bayes and Feature Selection

The earlier models learn a fixed set of parameters, then throw the training data away. This chapter covers three other habits. Instance-based models keep the data and compare new points to it. Probabilistic models estimate how likely each class is. Feature selection decides which inputs are worth keeping at all.

## Nearest neighbours and centroids

K-nearest neighbours (KNN) predicts by looking at the closest training points. It measures distance, usually Euclidean, and takes a majority vote among the $k$ nearest. Worked example. A query at $(0, 0)$ has three training points at distances $5$, $1.414$ and $10$. With $k = 3$, all three vote, and the label with the most votes wins. KNN needs no training step, but in its simplest form each prediction compares the query with every stored point. That gets expensive for large datasets.

Nearest centroid is much cheaper. It averages the training points of each class into one centroid, then predicts the class of the nearest centroid. Take class A with points $(0, 0)$ and $(2, 0)$, so its centroid is $(1, 0)$. Take class B with points $(5, 5)$ and $(5, 7)$, so its centroid is $(5, 6)$. A query at $(3, 2)$ is $2.828$ from the A centroid and $4.472$ from the B centroid, so it is class A. The tradeoff is that a centroid assumes each class is one compact blob.

A Gaussian process takes a different view. It keeps a distribution over functions, and a kernel decides how similar nearby outputs should be. Its strength is an honest uncertainty estimate that grows far from the data.

_Practice:_ [KNN: distance and neighbor lookup](problem:instance-based-probabilistic-knn), [Nearest centroid classifier](problem:instance-based-probabilistic-nearest-centroid), [Note: Gaussian Processes, a distribution over functions instead of over parameters](problem:instance-based-probabilistic-gaussian-processes)

## Naive Bayes and decision costs

Naive Bayes uses Bayes' rule: $P(\text{class} \mid x) \propto P(x \mid \text{class})\, P(\text{class})$. It assumes the features are independent given the class. That assumption is almost never true, but the method still ranks classes well.

For binary features, the Bernoulli model estimates for each word how often it appears in each class. Use Laplace smoothing, which adds one to each count, so no probability is zero. Worked example. In four spam emails, the word "free" appears 3 times, so $P(\text{free} \mid \text{spam}) = (3+1)/(4+2) = 0.667$. In four normal emails it appears once, so $P(\text{free} \mid \text{ham}) = (1+1)/(4+2) = 0.333$. With equal priors, an email containing "free" has a spam probability of $0.667$. For real-valued features, the Gaussian model fits a mean and variance per class and feature.

Accuracy is not always the right target. Suppose the model says spam with probability $0.3$ and not spam with $0.7$. If a missed spam costs 5 and a false alarm costs 1, the expected cost of predicting "not spam" is $0.3 \times 5 = 1.5$. The expected cost of predicting "spam" is $0.7 \times 1 = 0.7$. The cheaper answer is "spam", even though it is the less likely class. A cost matrix applied to the probabilities makes this choice.

_Practice:_ [Naive Bayes: Bernoulli log-likelihood](problem:instance-based-probabilistic-naive-bayes-bernoulli), [Stretch: Gaussian Naive Bayes](problem:instance-based-probabilistic-gaussian-naive-bayes), [Bayes decision rule with misclassification costs](problem:instance-based-probabilistic-bayes-minimum-risk-decision)

## Bayesian networks

A Bayesian network writes a joint distribution as a product of small tables. Each variable has a table over its parents. Take a chain where $A$ is a cause with $P(A = 1) = 0.3$, and $B$ depends on it with $P(B = 1 \mid A = 1) = 0.8$ and $P(B = 1 \mid A = 0) = 0.1$. Then $P(A = 1, B = 1) = 0.3 \times 0.8 = 0.24$. Also $P(B = 1) = 0.24 + 0.7 \times 0.1 = 0.31$, so $P(A = 1 \mid B = 1) = 0.24 / 0.31 \approx 0.774$. The tables are small, so the model stays manageable as the number of variables grows.

The Chow-Liu tree learns the structure from data. It weights each pair of variables by their mutual information, which is zero for independent variables, and keeps the maximum spanning tree. The result is the best tree-shaped model, and it has far fewer parameters than a full joint table.

_Practice:_ [Joint probability in a discrete Bayesian network](problem:bayes-network-joint-probability), [Chow-Liu tree from mutual information](problem:bayes-chow-liu-tree)

## Filter methods: score each feature alone

Feature selection removes inputs that add noise, cost, or training time. Filter methods score each feature without training a model. The chi-square test checks whether a categorical feature and the label are related. Take a referral source against conversion, with observed counts $[[30, 10], [20, 40]]$. The expected counts under independence are $[[20, 20], [30, 30]]$. The statistic is $\sum (O - E)^2 / E = 16.67$, which is large, so the source is clearly related to conversion.

Filters are cheap, but each feature is scored alone. They can miss features that only help in combination. Relief handles this better. For a point, it finds the nearest neighbour of the same class and the nearest neighbour of a different class. A feature gains weight when it separates the different-class neighbour and agrees with the same-class one.

_Practice:_ [Chi-square statistic for a categorical feature](problem:feature-selection-chi-square-statistic), [Relief feature weights](problem:feature-selection-relief-weights)

## Wrapper and sparse methods

Wrapper methods fit a model on each candidate subset. Forward selection starts empty and adds the feature that helps most, repeatedly. It is greedy, so it can miss the best subset. Orthogonal matching pursuit does the same job for a dictionary of candidate columns. It picks the column most correlated with the remaining residual, then refits.

Sparse methods let the penalty do the choosing. Lasso adds an L1 penalty, and ISTA solves it with a gradient step followed by soft thresholding:

$$\text{soft}(z, t) = \operatorname{sign}(z)\,\max(|z| - t, 0)$$

Soft thresholding with $t = 1$ maps $3$ to $2$, maps $0.5$ to $0$, and maps $-2.5$ to $-1.5$. Small coefficients become exactly zero, so the model is sparse.

_Practice:_ [Forward selection with a model in the loop](problem:feature-selection-forward-selection), [Orthogonal matching pursuit](problem:feature-selection-orthogonal-matching-pursuit), [Sparse coding with ISTA](problem:feature-selection-ista-sparse-coding)

## Common mistakes

- **Using KNN on unscaled features.** A feature in thousands dominates distance over one in fractions. Scale the features first.
- **Using zero counts in Naive Bayes.** One unseen word sets the whole product to zero. Use Laplace smoothing.
- **Ranking features by chi-square across very different category counts.** Columns with many levels get larger statistics for free. Compare with care.
- **Choosing the most probable class when errors have different costs.** Apply the cost matrix to the probabilities.
- **Trusting forward selection's greedy result as the best subset.** It is a good heuristic, not a guarantee. Check it on validation data.

## Check yourself

1. Why does KNN have no training step, and what does it pay for that at prediction time?
2. What does Laplace smoothing add to each count, and why?
3. A model gives class A probability 0.6 and class B 0.4. Misclassifying B as A costs 10, and the reverse costs 1. Which class should you predict?
4. Why can a filter method miss a feature that only matters in combination with another?
5. What does soft thresholding with $t = 2$ return for the input $1.5$?
6. Why is the chi-square test a filter method rather than a wrapper?

<details class="answers">
<summary>Show answers</summary>

1. It stores the training data and compares each query with it when asked. The price is a full distance computation per query, which grows with the dataset.
2. It adds 1 to each count, so no word probability is exactly zero. Without it, one unseen word makes the whole product zero.
3. Predict B. The expected cost of predicting A is $0.4 \times 10 = 4$, and of predicting B is $0.6 \times 1 = 0.6$.
4. The filter scores each feature alone, so it cannot see that two features are useful together.
5. It returns 0, because $1.5$ is inside the threshold.
6. It scores each feature from a contingency table without fitting any model, which is what a filter does.

</details>
