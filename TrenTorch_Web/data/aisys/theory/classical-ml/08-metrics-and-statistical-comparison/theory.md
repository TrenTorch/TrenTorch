# Metrics and Statistical Comparison

The last chapter covered how to split data and tune models. This one covers the scores themselves. Each metric answers a different question, and each can be fooled in its own way. A single number can make a weak model look strong. Some metrics also need a statistical test before you can say that one model really beats another.

## Regression scores

The mean squared error is in squared units, which are hard to read. R-squared rescales it against a baseline that always predicts the mean. Worked example. For targets $3, 5, 7$ and predictions $2.5, 5, 8$, the residual sum of squares is $1.25$ and the total sum of squares is $8$. So $R^2 = 1 - 1.25 / 8 = 0.844$. A score of 0 means no better than the mean, and a negative score means worse.

R-squared drops when predictions are shifted, even if the errors are otherwise unchanged. Explained variance ignores a constant offset. Shift the same predictions up by 1, and the explained variance stays at $0.854$, while R-squared falls from $0.844$ to $0.344$.

Mean absolute percentage error (MAPE) reads as a percent of the true value. For true values $100$ and $200$ with errors 10 and 20, each error is 10 percent, so MAPE is 10. It breaks when a true value is zero, and it punishes misses on small values more than large ones.

_Practice:_ [R-squared score](problem:evaluation-regression-r2-score), [Mean absolute percentage error](problem:evaluation-regression-mape), [Explained variance score](problem:evaluation-regression-explained-variance)

## Accuracy and its partners

Accuracy is misleading when one class dominates. Balanced accuracy averages the recall of each class. Take 95 negatives and 5 positives, with a model that always says negative. Accuracy is $0.95$, but balanced accuracy is $(1.0 + 0.0) / 2 = 0.5$.

Specificity is the true negative rate, $\text{TN} / (\text{TN} + \text{FP})$. With 80 true negatives and 20 false positives, it is $0.8$. Read it next to recall, because a model that rarely says positive has high specificity.

The F-beta score sets how much recall counts against precision. With precision $0.5$ and recall $0.8$, F1 is $0.615$, and F2 weights recall more: $(1 + 4)(0.5)(0.8) / (4 \cdot 0.5 + 0.8) = 0.714$.

Matthews correlation coefficient (MCC) uses all four cells of the confusion matrix. With TP 40, TN 30, FP 10 and FN 20, the numerator is $40 \times 30 - 10 \times 20 = 1000$. The denominator is $\sqrt{50 \cdot 60 \cdot 40 \cdot 50} \approx 2449.5$, giving $0.408$. MCC reaches 1 only for a perfect table.

Cohen's kappa compares agreement with chance. Two labelers agree on 90 percent of items, and each uses each label half the time. Chance agreement is 0.5, so $\kappa = (0.9 - 0.5) / (1 - 0.5) = 0.8$.

_Practice:_ [Balanced accuracy](problem:evaluation-classification-balanced-accuracy), [Specificity: true negative rate](problem:evaluation-classification-specificity), [F-beta score](problem:evaluation-classification-fbeta-score), [Matthews correlation coefficient](problem:evaluation-classification-matthews-correlation), [Cohen's kappa](problem:evaluation-classification-cohens-kappa)

## Scoring probabilities and rankings

When a model outputs probabilities, score the probabilities. Log loss is the average negative log of the probability given to the true label. Predicting 0.5 always gives $\ln 2 \approx 0.693$. The Brier score is the mean squared gap between probability and label. Take probabilities $0.9$ and $0.2$ for true labels 1 and 0. The Brier score is $0.025$, and the log loss is $0.164$.

Average precision summarizes the precision-recall curve. Walk down the ranking and add each positive's precision, weighted by the recall gained there. Take ranked labels $1, 0, 1, 0$ with two positives in total. The first positive adds $0.5 \times 1$, and the second adds $0.5 \times 2/3$. The total is $0.833$.

AUC is the chance that a random positive scores above a random negative. Take positive scores $0.9$ and $0.6$, and negative scores $0.7$ and $0.2$. Three of the four pairs are ordered correctly, so AUC is $0.75$. AUC ignores calibration, and any monotone change to the scores leaves it the same. A model can have a high AUC and poor probabilities.

_Practice:_ [Log loss (cross-entropy)](problem:evaluation-classification-log-loss), [Brier score](problem:evaluation-classification-brier-score), [Average precision](problem:evaluation-classification-average-precision), [AUC as the Mann-Whitney rank statistic](problem:eval-auc-rank-statistic)

## Many classes and many tags

With several classes, F1 can be averaged two ways. Micro F1 pools all decisions, and macro F1 averages the per-class scores. Take class A with TP 9, FP 1, FN 1, and class B with TP 1, FP 1, FN 9. Pooled, the micro F1 is $0.625$. Per class, the F1 scores are $0.9$ and $0.167$, so macro F1 is $0.533$. Macro F1 exposes the weak small class.

In multilabel problems, one row has several tags. Hamming loss is the fraction of wrong tag decisions. Two rows with three tags each, where one tag is wrong, give $1/6 \approx 0.167$.

_Practice:_ [Micro and macro F1](problem:evaluation-classification-micro-macro-f1), [Hamming loss for multilabel](problem:evaluation-classification-hamming-loss)

## Testing whether one model is really better

Two models scored on the same folds give paired differences. A paired t-test checks whether the mean difference is zero. Take five fold differences: $0.02, 0.01, 0.03, 0.00, 0.02$. Their mean is $0.016$, and the t statistic is $3.14$ with 4 degrees of freedom. The two-sided 5 percent critical value is about 2.78, so the difference is significant.

The test is too eager when folds repeat the same data. Repeated splits share most training rows, so their scores move together. The naive variance factor is $1/J$ for $J$ repeats. The corrected resampled t-test adds $n_{\text{test}}/n_{\text{train}}$ to it, giving $1/J + n_{\text{test}}/n_{\text{train}}$. For 10-fold cross-validation that ratio is $1/9$. The corrected test is wider, so it is more conservative.

_Practice:_ [Paired t-test on cross-validation folds](problem:eval-paired-t-statistic), [Corrected resampled t-test for repeated splits](problem:eval-corrected-resampled-t)

## Comparing many models

With three or more models over several datasets, run the Friedman test on ranks. Ranks remove each dataset's scale, so no dataset dominates. The Friedman test only says that some models differ. The Nemenyi critical difference then says which pairs differ. Two models are different if their average ranks are farther apart than the critical difference. A diagram of these intervals is the usual report.

Error rate alone hides the cost of each mistake. The normalized expected cost takes the cost ratio and the class prior into one weight. With equal costs and a balanced prior, the weight is 0.5, and the cost equals the average of the two error rates. For false negative rate 0.2 and false positive rate 0.1, the cost is $0.15$.

_Practice:_ [Friedman test for comparing several classifiers](problem:eval-friedman-statistic), [Nemenyi critical difference after the Friedman test](problem:eval-nemenyi-cd), [Normalized expected cost for a classifier](problem:eval-normalized-expected-cost)

## Common mistakes

- **Reading accuracy alone on imbalanced data.** Use balanced accuracy, MCC or per-class recall.
- **Comparing R-squared across tasks.** It depends on the spread of the target. Read it with the error size in real units.
- **Treating AUC as calibration.** A high AUC does not mean the probabilities are right. Check log loss or a reliability diagram.
- **Testing repeated folds with a plain t-test.** Overlapping training sets inflate significance. Use the corrected test.
- **Ranking models by one dataset.** Use several datasets and the Friedman test before naming a winner.

## Check yourself

1. Why does shifting all predictions by 1 change R-squared but not explained variance?
2. A model always predicts the majority class with 95 percent of rows in that class. What are its accuracy and balanced accuracy?
3. Why is AUC unchanged when every score is passed through the same increasing function?
4. In micro F1 and macro F1, which one exposes a poor small class, and why?
5. Why does a plain paired t-test on repeated splits overstate significance?
6. What does the Nemenyi test tell you that the Friedman test does not?

<details class="answers">
<summary>Show answers</summary>

1. R-squared compares squared error with the variance of the target around its mean, so a constant shift adds error. Explained variance uses the variance of the residuals, which a shift does not change.
2. Accuracy is 0.95. Balanced accuracy is 0.5, because the positive class has recall 0.
3. AUC depends only on the order of the scores. An increasing function keeps every pair in the same order.
4. Macro F1. It averages per-class scores, so a poor small class pulls it down. Micro F1 pools the counts, so large classes dominate it.
5. Repeated splits share training rows, so their scores are correlated. The test treats them as independent, which shrinks the variance estimate.
6. Friedman says that some difference exists among the models. Nemenyi says which specific pairs of models differ.

</details>
