# Data Preparation

A model learns whatever the table says, including its mistakes. Data preparation is the work done before training: fix the holes, handle the odd values, turn categories into numbers, scale features, and split the rows so that the test score can be trusted.

## Missing values and outliers

`NaN` (not a number) marks a missing value in a float column. It never equals anything, not even itself, so `x == np.nan` is always `False`. Test for it with `np.isnan` or pandas' `isna()`.

Before filling a gap, ask why it is missing. There are three cases. **MCAR** (missing completely at random) means the gap is unrelated to anything, so ignoring it is mostly harmless. **MAR** (missing at random) means the chance of a gap depends on other columns, so those columns must be used. **MNAR** (missing not at random) means the value itself caused the gap, such as high earners skipping the income question. No fill can repair MNAR from the data alone.

Mean imputation fills gaps with the column average. It keeps the average unchanged, but one bad value moves it. Worked example. The observed ages are $[22, 25, 31, 999, 28]$. The 999 is a typing error. The mean is 221.0, while the median is 28.0. A blank filled with the mean would be 221, so the median is the safer fill when outliers are possible.

The **IQR rule** flags values below $Q_1 - 1.5\,\mathrm{IQR}$ or above $Q_3 + 1.5\,\mathrm{IQR}$. The **z-score rule** flags values with $|z| > 3$. The z-score method is weaker because the outlier inflates the mean and standard deviation it is measured against. Worked example. In $[10, 11, 12, 11, 10, 12, 11, 10, 12, 500]$, the IQR fence is 14.6, so 500 is flagged at once. Its z-score is about 3.0, right on the threshold.

_Practice:_ [Detecting & Imputing Missing Values](problem:math-missing-values) · [Missingness Patterns](problem:data-science-missingness-patterns) · [Outlier Detection](problem:math-outlier-detection)

## Encoding categories as numbers

A model needs numbers, and assigning `NYC=0, LA=1, Chicago=2` invents a distance between cities. **One-hot encoding** avoids that. A column with $k$ categories becomes $k$ columns, and each row has exactly one 1. Keep the category order fixed. A model trained with `["bird", "cat", "dog"]` must see `"dog"` in the same column at prediction time.

**Ordinal encoding** keeps one column and uses the rank of each value. It fits only when the categories have a real order, such as small, medium and large.

**Target encoding** replaces each category with the average label of its rows. It is useful for columns with thousands of values, but it is dangerous. A category seen once has a mean of exactly its one label, so the feature leaks the answer. The fix is smoothing toward the overall mean:

$$\text{enc}(c) = \frac{n_c\,\bar{y}_c + m\,\bar{y}}{n_c + m}$$

Here $n_c$ is the number of rows in category $c$, $\bar{y}_c$ is that category's label mean, $\bar{y}$ is the overall mean and $m$ is the smoothing strength. Worked example. A category with $n_c = 2$, $\bar{y}_c = 1.0$ and $\bar{y} = 0.5$, with $m = 2$, gives $(2 \cdot 1.0 + 2 \cdot 0.5) / 4 = 0.75$. With $m = 0$ it would be the raw mean, 1.0. The encoding must also be computed out-of-fold, so that no row's own label helps encode that row.

_Practice:_ [One-Hot Encoding](problem:math-one-hot-encoding) · [Ordinal & Target Encoding](problem:data-science-ordinal-target-encoding)

## Scaling and reshaping numbers

Features in different units, such as age and income, need rescaling. **Standardization** gives each column mean 0 and standard deviation 1: $z = (x - \text{mean}) / \text{std}$. **Min-max scaling** maps the column to $[0, 1]$: $(x - \min) / (\max - \min)$.

The rule that matters most is **fit on training data only**. Compute the mean and standard deviation (or min and max) from the training rows, then apply those same numbers to the test rows. Worked example. Training values $[10, 20, 30, 40]$ have mean 25 and population standard deviation 11.18. A test value of 50 standardizes to 2.2361, the same number a model would see at prediction time. If you refit on the test set, the test data sets its own scale, and the score is inflated.

```python
import numpy as np

train = np.array([10, 20, 30, 40.])
mu, sd = train.mean(), train.std()        # fit on training data only
print(round((50 - mu) / sd, 4))           # test value 50
```

Output: `2.2361`

Scaling does not change shape. A column with a long right tail stays skewed. A log transform compresses a long right tail. For $x = [1, 2, 3, 4, 100]$ the skewness is 1.4975 raw and 1.3199 after $\ln(1 + x)$. The log helps, but one large value still pulls. Linear models and anything that assumes symmetric noise benefit most.

_Practice:_ [Feature Scaling](problem:math-feature-scaling) · [Skew Transforms](problem:data-science-skew-transforms)

## Building and choosing features

**Feature engineering** adds a column that makes the rule easy for the model. A linear model can only form weighted sums, so it cannot compute $x^2 + y^2$ by itself. If the label is "inside a circle of radius 3", the radius $\sqrt{x^2+y^2}$ turns a hard problem into one threshold. A point at $(2, 2)$ has radius 2.83, which is inside.

**Feature selection** removes columns before training, using cheap statistics. Drop columns whose variance is near zero, since they cannot tell rows apart. Drop one of any pair whose correlation exceeds a threshold, since it repeats the same information. Keep the columns most correlated with the label. These are filters. They can miss a feature whose link to the label is curved, and any score that uses the label must be computed on training rows only.

_Practice:_ [Feature Engineering](problem:math-feature-engineering) · [Feature Selection](problem:data-science-feature-selection)

## Splits, imbalance and leakage

Take 20 rows from 100 with 5 fraud cases. The chance of drawing no fraud at all is about 32%. **Stratified sampling** draws the classes separately in their true proportions, so the sample holds $20 \cdot 0.05 = 1$ fraud row and $19$ legitimate rows.

Split before you do anything that looks at the labels. The three sets are **training** (to learn from), **validation** (to choose settings) and **test** (touched once). For time-ordered data, the test rows must come after the training rows.

For imbalance, **class weights** $w_k = n / (K\,n_k)$ scale the loss so each class counts equally. With 95 legitimate and 5 fraud rows in 100, the weights are 0.5263 and 10.0. Resample only the training rows, because copies of the same row on both sides of the split is a leak. Report precision and recall, not accuracy: a model that always says "legitimate" scores 95% and catches no fraud.

**Data leakage** means information that will not exist at prediction time influenced training. A feature that correlates almost perfectly with the label deserves suspicion before praise.

_Practice:_ [Stratified Sampling](problem:math-stratified-sampling) · [Train, Validation & Test Splits](problem:data-science-data-splits) · [Class Imbalance](problem:data-science-class-imbalance) · [Data Leakage](problem:math-data-leakage)

## Common mistakes

- **Filling with the mean on skewed data.** A single extreme value moves it. Fix: use the median, and check the distribution first.
- **Fitting a scaler or encoder on all rows.** The test set then shapes the training features. Fix: fit on training rows, then apply the same parameters to the rest.
- **Oversampling before the split.** Copies land on both sides and inflate the test score. Fix: split first, then resample the training rows only.
- **Trusting accuracy on imbalanced data.** Fix: report precision, recall and the precision-recall curve.

## Check yourself

1. Why is the median a safer fill than the mean for the ages $[22, 25, 31, 999, 28]$?
2. A category has $n_c = 1$ row with label 1, and the overall mean is 0.5. Why does smoothing with $m = 2$ matter?
3. The test value 50 standardizes to 2.2361 using training statistics. What goes wrong if you recompute mean and standard deviation on the test set?
4. Why can a linear model not solve "inside a circle" from raw $(x, y)$, but can after adding the radius?
5. Why must you split before oversampling?

<details class="answers">
<summary>Show answers</summary>

1. The 999 typing error pulls the mean to 221.0, but the median stays at 28.0. A blank filled with the mean would be 221, which is absurd.
2. With $m = 2$, the encoding is $(1 \cdot 1 + 2 \cdot 0.5)/3 \approx 0.67$, pulled toward the overall mean. Without smoothing, the single row sets the feature to exactly its own label, which leaks the target.
3. The test set would set its own mean and spread, so the feature is scaled differently from training. The model then sees values on a scale it never learned, and the test score is no longer an honest estimate.
4. A linear model can only form weighted sums of $x$ and $y$. The radius $\sqrt{x^2+y^2}$ is a nonlinear combination, so adding it makes the rule a single threshold.
5. Copies of a row would land on both sides of the split, so the test rows are not new. That inflates the score.

</details>
