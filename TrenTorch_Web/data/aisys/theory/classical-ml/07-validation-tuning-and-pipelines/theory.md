# Validation, Tuning and Pipelines

A model score means little unless the model was tested on rows it never trained on. This chapter covers how to hold data back, how to read the results, how to tune settings such as tree depth or the learning rate, and how to avoid leaking test information into training. Most mistakes in applied ML come from one of these areas.

## Holding data back

A train/test split keeps one part of the data for the final test. Its score depends on which rows landed in the test set. K-fold cross-validation fixes this. The data is cut into $k$ folds. Each fold takes a turn as the validation set while the rest trains the model. Every row is validated exactly once, and the $k$ scores are averaged.

Classes that are rare need care. A random split can leave a rare class out of one side. A stratified split divides each class separately, so both sides keep the same class share. Worked example: 10 positives and 90 negatives, split 80/20, gives 2 positives and 18 negatives in the test set. A random split can easily give 0 or 5 positives instead.

_Practice:_ [Train/test split, k-fold cross-validation, bootstrapping](problem:evaluation-splitting-and-resampling), [Stratified train-test split](problem:evaluation-stratified-train-test-split)

## Diagnosing fit: bias, variance and curves

Error has two main sources. Bias is error from a model too simple for the pattern. Variance is error from a model too sensitive to the training sample. A straight line fitted to a curve has high bias, and a very deep tree has high variance.

Learning curves plot error against training set size. If both the training error and the validation error are high and close together, more data will not help, and the model needs more capacity. If there is a large gap, more data or regularization is the better fix.

Validation curves plot error against one hyperparameter, such as tree depth. The training error falls as the model gets more complex. The validation error falls first, then rises once the model starts to overfit. The best value sits near the bottom of the validation curve.

_Practice:_ [Bias-variance tradeoff](problem:evaluation-bias-variance-tradeoff), [Learning curves: training/validation error vs. dataset size](problem:evaluation-learning-curves), [Validation curves: training/validation error vs. one hyperparameter](problem:evaluation-validation-curves)

## Searching and stopping

Grid search tries every combination in a fixed set of values. Three values of the learning rate and two depths give $3 \times 2 = 6$ fits. Random search draws a fixed number of configurations and often finds good settings faster. Bayesian optimization fits a model of the score and picks the next setting using its uncertainty.

Early stopping is a cheaper way to choose the training length. Train for many epochs, track the best validation loss, and stop after `patience` epochs with no improvement. Worked example: losses $10, 8, 6, 5, 4, 3, 3.5, 4, 4.5$ with patience 3. Counting epochs from 0, the best loss is 3 at epoch 5. The run stops at epoch 8, which is three epochs later, and the model from epoch 5 is returned.

_Practice:_ [Grid search over a hyperparameter grid](problem:evaluation-grid-search), [Random search, contrasted against grid search](problem:evaluation-random-search), [Note: Bayesian optimization for hyperparameter search](problem:evaluation-bayesian-optimization), [Early stopping: halting training at the best validation checkpoint](problem:evaluation-early-stopping)

## Honest tuning

Tuning uses the validation scores to pick a setting. The reported score then looks better than it should, because the setting was chosen on those same folds. Nested cross-validation fixes this. An outer loop holds out data that the tuning never touches. An inner loop does the tuning on the remaining rows. The outer scores are the honest estimate.

Imbalance changes the choice too. Accuracy can reward a model that always predicts the majority class. Take 90 negatives and 10 positives, and a model that predicts negative every time. Its accuracy is $0.9$, but its balanced accuracy is $(1.0 + 0.0) / 2 = 0.5$. Balanced accuracy averages the recall of each class, so it cannot be gamed this way.

_Practice:_ [Nested cross-validation, and why plain CV leaks hyperparameter choices](problem:evaluation-nested-cross-validation), [Model selection under class imbalance](problem:evaluation-model-selection-class-imbalance)

## Metrics that fit the goal

For a spam filter, precision asks how many flagged emails were really spam, and recall asks how many spam emails were flagged. Take 40 true positives, 10 false positives and 20 false negatives. Precision is $0.8$, recall is $0.667$, and F1, their harmonic mean, is $0.727$.

Probability outputs need checking too. A model is calibrated when its 0.8 predictions come true about 80 percent of the time. Take ten predictions of 0.8 with six positives. The gap between confidence and accuracy is $0.2$ for that bin. Reliability diagrams show this gap for every bin.

Raising a score threshold trades recall for precision. Pick it on validation data.

When mistakes have different costs, count the cost. With a cost of 10 for each missed case and 1 for each false alarm, five misses and twenty false alarms out of 100 give a cost of $(5 \times 10 + 20 \times 1) / 100 = 0.7$.

For ranked lists, Precision@k looks at the top $k$. Take 3 relevant items in the top 5, out of 10 relevant items in total. Precision@5 is $0.6$ and Recall@5 is $0.3$.

Two classifiers on the same test set can be compared with McNemar's test. Count the rows that only one model gets right. With $b = 10$ and $c = 2$, the corrected statistic is $(|10 - 2| - 1)^2 / 12 \approx 4.08$. That is above 3.84, so the difference is significant at the 5 percent level.

_Practice:_ [Precision, Recall, F1, ROC, AUC](problem:evaluation-classification-metrics), [Calibration: does a predicted probability of 0.8 mean 80% of the time](problem:evaluation-calibration), [Threshold optimization for imbalanced classification](problem:evaluation-threshold-optimization), [Cost-sensitive error rate](problem:evaluation-cost-sensitive-error), [Precision@k and Recall@k](problem:evaluation-precision-recall-at-k), [McNemar's test for comparing two classifiers](problem:evaluation-mcnemar-test)

## Baselines and pipelines

Before trusting a model, compare it with a baseline. The majority-class baseline always predicts the most common label. If 60 percent of rows are class 0, it scores 0.6 accuracy. The regression version predicts the training mean. Its squared error on targets $2, 4, 6$ is $2.67$. A model that cannot beat these has learned nothing useful.

Preprocessing must learn only from training rows. A standard scaler stores the training mean and standard deviation. Take training values $1, 2, 3$, with mean 2 and standard deviation 0.816. A test value of 5 becomes $3.67$. The test data never changes the stored numbers. A min-max scaler works the same way with the training minimum and maximum. For training values $2, 4, 6$, a test value of 8 becomes $1.5$.

A one-hot encoder makes one column per category, fitted on training data. A category never seen in training has no column, so the encoder must report it clearly.

A pipeline chains these steps, so the fit and transform order is always the same. Put the scaler and model in one pipeline, then cross-validate the whole pipeline. Scaling inside each fold then avoids leakage.

_Practice:_ [Majority-class baseline](problem:evaluation-majority-class-baseline), [Mean regressor baseline](problem:evaluation-mean-regressor-baseline), [Standard scaler without leakage](problem:evaluation-standard-scaler-no-leakage), [Transformer pipeline](problem:evaluation-transformer-pipeline), [One-hot encoder with fitted categories](problem:evaluation-one-hot-encoder)

## Common mistakes

- **Fitting the scaler on all rows before splitting.** The test set then shapes the training numbers. Fit only on training rows.
- **Reporting the best grid score as the result.** That score is optimistic. Use nested cross-validation.
- **Choosing the early-stopping model by the last epoch.** Return the best-validation epoch, not the final one.
- **Using accuracy on imbalanced data.** A majority-class model can look good. Use balanced accuracy, F1 or recall.

## Check yourself

1. Why does stratification matter when one class is rare?
2. A learning curve shows high training and validation error that are close together. What does that suggest?
3. Why does nested cross-validation give a lower, more honest score than tuning on the same folds?
4. Early stopping with patience 2 sees losses 5, 4, 4.5, 4.2. Which epoch's model is returned?
5. Why is balanced accuracy more useful than accuracy on a 90/10 dataset?
6. Why must a pipeline's scaler be refitted inside each cross-validation fold?

<details class="answers">
<summary>Show answers</summary>

1. A random split can leave the rare class almost absent from one side, making that score unreliable. Stratifying keeps the class share on both sides.
2. The model is underfitting. It is too simple, so more data alone will not help much. Use a more flexible model.
3. Tuning on the folds used for reporting picks settings that got lucky there. The outer loop reports on rows the tuning never saw.
4. Counting epochs from 0, the best loss is 4 at epoch 1. Epochs 2 and 3 do not beat it, so with patience 2 the run stops after epoch 3. The model from epoch 1 is returned.
5. A model that always predicts the majority class scores 0.9 accuracy but 0.5 balanced accuracy, so the balanced score exposes it.
6. If the scaler is fitted on all rows, the validation fold leaks into the training numbers. Fitting inside each fold keeps the validation rows unseen.

</details>
