# Decision Trees and Ensembles

A decision tree answers a series of yes-or-no questions. Each question tests one feature against a threshold. Each answer sends the row to a smaller group. The final group, a leaf, gives the prediction. One tree is easy to read, but it is unstable. A small change in the data can change the top split and the whole shape below it. Ensembles fix this by combining many trees.

## Choosing a split

A node is pure when all its labels agree. A tree picks the question that makes the child groups purer. Gini impurity measures the chance that two labels drawn at random from a group disagree:

$$\text{Gini} = 1 - \sum_c p_c^2$$

Worked example. A group of labels $[0, 0, 1, 1]$ has Gini $0.5$. A group $[0, 0, 0, 1]$ has Gini $0.375$.

The gain of a split is the parent's impurity minus the weighted impurity of the children. Take the parent $[0, 0, 0, 1, 1, 1]$ with Gini $0.5$. Split it into $[0, 0, 0, 1]$ and $[1, 1]$. The children give $\frac{4}{6}(0.375) + \frac{2}{6}(0) = 0.25$, so the gain is $0.25$. Entropy works the same way. Information gain on this split is $0.459$ bits.

To find a split on a number, try thresholds halfway between consecutive sorted values. A threshold between two neighboring values sends the same rows left, so the midpoints are enough. Missing values need a rule. One option is to learn a default side from the training data.
Information gain favors features with many values. A column of unique IDs gives a perfect split with no meaning. Gain ratio divides the gain by the split information, which grows with the number of branches. Take a split of 8 rows into groups of sizes $4, 2, 1, 1$ with a gain of $0.25$. The split information is $1.75$ bits, and the gain ratio is $0.25 / 1.75 \approx 0.143$.

_Practice:_ [Gini Impurity for a split](problem:decision-trees-gini-impurity), [Information Gain for a split](problem:decision-trees-information-gain), [Decision Tree best split (assemble a minimal tree)](problem:decision-trees-best-split-minimal-tree), [Best split threshold for a continuous feature](problem:decision-trees-best-threshold-continuous-feature), [Gain ratio for a categorical feature](problem:decision-trees-gain-ratio), [Split gain with missing feature values](problem:decision-tree-missing-value-split), [Oblique split gain](problem:decision-tree-oblique-split)

## Regression trees, pruning and importance

For numbers, a tree uses variance instead of Gini. A leaf predicts the mean of its targets, which is the constant with the least squared error. Take $y = [1, 2, 3, 10, 11, 12]$, which has variance $20.92$. Split at $x \le 3$. The left side has mean 2 and variance $0.67$. The right side has mean 11 and variance $0.67$. The variance reduction is $20.25$.

A deep tree memorizes its training rows. Pruning cuts it back. Pre-pruning stops growing when a branch has too few samples, set by `min_samples_leaf`. Post-pruning grows the full tree, then removes branches that do not help on validation data. When two trees tie, keep the simpler one.

Feature importance adds up, for each feature, the gains from the splits that use it. Each gain is weighted by the fraction of rows that reached that node. The totals are then divided by their sum, so they add to 1.

_Practice:_ [Regression trees: splitting on variance reduction instead of Gini](problem:decision-trees-regression-trees), [Pruning (pre-pruning, post-pruning)](problem:decision-trees-pruning), [Feature importance from a fitted tree](problem:decision-trees-feature-importance)

## Bagging and random forests

Bagging trains each tree on a bootstrap sample. That sample is drawn with replacement, with the same size as the data. About 63 percent of the rows appear in each sample, and the rest are out of the bag. A random forest adds one more source of difference: each split considers only a random subset of features.

Classification forests take a majority vote. Five trees voting $[1, 0, 1, 1, 0]$ give class 1 with three votes. Regression forests average the trees.

Out-of-bag error comes for free. For each row, average only the trees that did not train on it. That average works as a validation prediction without holding out any data. Extra-trees go one step further and pick each split threshold at random, which makes the trees more different and faster to build.

_Practice:_ [Random Forest: majority vote aggregation](problem:ensembles-random-forest-majority-vote), [Stretch: bagging concept](problem:ensembles-bagging), [Random Forest regression, and out-of-bag error estimation](problem:ensembles-random-forest-regression-oob), [Extra-trees random split](problem:ensembles-extra-trees-random-split)

## Boosting: fitting the errors

Bagging builds trees independently. Boosting builds them in order, and each new tree targets what the ensemble still gets wrong. For squared loss, the negative gradient is the residual, $y - \hat{y}$. Fit a tree to the residuals and add a shrunken copy of it to the prediction.

Worked example. Targets are $[3, 5, 8]$, so the starting prediction is their mean, $5.33$. The residuals are $[-2.33, -0.33, 2.67]$. With learning rate 0.5 and a tree that predicts those residuals exactly, the new predictions are $[4.17, 5.17, 6.67]$.

AdaBoost uses weighted samples instead. After each round, the rows the stump got wrong are upweighted. Take four rows with equal weight $0.25$, where a stump misses one row. The error is $0.25$, and the stump's vote is $\alpha = \frac{1}{2}\ln 3 \approx 0.549$. The missed row's weight rises to $0.5$, and the other three fall to about $0.167$ after normalizing.

Modern libraries use second-order steps. Each leaf value is $-G / (H + \lambda)$, where $G$ and $H$ are the sums of gradients and Hessians in the leaf, and $\lambda$ is a penalty. For gradients $[0.5, -0.5, 0.5]$ with Hessians $0.25$ each and $\lambda = 1$, the leaf value is $-0.286$. Histogram methods bin each feature into a fixed number of buckets first. That makes split search cheap on large data.

_Practice:_ [Gradient Boosting: fit one tree to the negative gradient of the loss](problem:ensembles-gradient-boosting-negative-gradient), [Full boosting loop: assemble a minimal booster](problem:ensembles-full-boosting-loop), [AdaBoost: reweighting misclassified samples each round](problem:ensembles-adaboost), [Stretch: regularized boosting (shrinkage + L2 leaf penalty, XGBoost-style)](problem:ensembles-regularized-boosting), [Newton leaf weights and split gain](problem:ensembles-newton-leaf-weights), [Note: histogram-based boosting (LightGBM-style binning), why it is faster at scale](problem:ensembles-histogram-boosting)

## Voting, stacking and diversity

Hard voting counts each model's label. Soft voting averages probabilities. They can disagree. Take three models for two classes. Their probabilities for class 1 are $0.1$, $0.6$ and $0.55$. Hard voting gives class 1 two votes. Soft voting averages to $0.42$ for class 1, so class 0 wins.

Weighted votes let stronger models count more. Weights of $0.5$, $0.3$ and $0.3$ with votes $[1, 0, 0]$ give class 0 a score of $0.6$ against $0.5$ for class 1.

Stacking learns the weights. Out-of-fold predictions from each base model feed a simple linear model, so no model is scored on rows it trained on.

Why does averaging help? For squared loss, the ensemble error equals the average member error minus the average disagreement. Take predictions $[1.0, 2.5, 3.5]$ against a truth of 2. The average member error is $1.167$, the disagreement is $1.056$, and the ensemble error is $0.111$. Pairwise measures such as disagreement and the Q-statistic capture the same idea. For a pair with counts 3, 3, 1, 3 of joint right and wrong answers, the Q-statistic is $0.5$ and the disagreement is $0.4$.

_Practice:_ [Hard vs. soft voting](problem:ensembles-hard-and-soft-voting), [Weighted majority vote](problem:ensembles-weighted-majority-vote), [Stacking with out-of-fold predictions](problem:ensembles-stacking-oof), [Error-ambiguity decomposition](problem:ensembles-error-ambiguity-decomposition), [Disagreement measure between two classifiers](problem:ensemble-pairwise-disagreement), [Q-statistic for a pair of classifiers](problem:ensemble-q-statistic)

## Common mistakes

- **Scoring a tree on its training rows.** A deep tree scores perfectly there. Hold out validation rows, or use out-of-bag predictions.
- **Using information gain with ID-like columns.** Such a column wins every split. Use gain ratio, or drop the column.
- **Bootstrapping without replacement.** Without replacement, every bag is the same set of rows. Draw with replacement.
- **Using a high learning rate with many boosting rounds.** The model overfits quickly. Lower the learning rate and tune the number of rounds on validation data.

## Check yourself

1. What is the Gini impurity of the labels $[1, 1, 1, 0]$?
2. Why are split thresholds placed at midpoints between sorted values?
3. Why does out-of-bag error need no separate validation set?
4. In gradient boosting with squared loss, what does the next tree learn?
5. Why does gain ratio penalize a feature with many distinct values?
6. Hard voting and soft voting disagree. What does that tell you about the models?

<details class="answers">
<summary>Show answers</summary>

1. Gini is $1 - (0.75^2 + 0.25^2) = 0.375$.
2. Any threshold between two neighboring values sends the same rows to each side, so the midpoint represents the whole gap.
3. Each row was left out of about a third of the trees, so the trees that did not see it give an honest prediction for it.
4. The residuals, which are the targets minus the current predictions.
5. A feature with many values splits the data into many small groups. Gain ratio divides by the split information, which grows with the number of groups.
6. At least one model is confident while the others lean slightly the other way. The votes and the average point to different answers.

</details>
