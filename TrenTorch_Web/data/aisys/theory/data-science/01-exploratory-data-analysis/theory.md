# Exploratory Data Analysis

Exploratory data analysis (EDA) is the first look at a dataset. You summarize each column, count the holes, and check for impossible values before you decide what to model.

## Summaries before plots

A dataset is a table. Each row is one example and each column is one feature. Before you draw anything, a few numbers answer "what does this column look like?"

The **mean** locates the centre. The **median** is the middle value. The **standard deviation** measures spread. **Skewness** measures lopsidedness. When the mean sits well above the median, the column probably has a long right tail.

Skewness is the average of the cubed z-scores. A z-score says how many standard deviations a value sits from the mean:

$$\operatorname{skew}(x) = \operatorname{mean}\left(\left(\frac{x - \operatorname{mean}(x)}{\operatorname{std}(x)}\right)^{3}\right)$$

Cubing keeps the sign. Values far above the mean push the result positive, and values far below push it negative. A symmetric column gives a value near 0.

Worked example. Take $x = [1, 2, 2, 3, 10]$. The mean is 3.6, the median is 2, and the population standard deviation is 3.2619. The value 10 has a z-score of 1.962 and cubes to 7.553. The skewness is 1.3609, a clear right tail.

```python
import numpy as np

def skewness(x):
    z = (x - x.mean()) / x.std()
    return float(np.mean(z ** 3))

print(round(skewness(np.array([1, 2, 2, 3, 10.])), 4))
```

Output: `1.3609`

_Practice:_ [Summarizing Distributions](problem:math-summarizing-distribution)

## Relationships between columns

**Correlation** measures how two numeric columns move together, from -1 to +1. A **correlation matrix** holds the correlation of every pair of features. A pair near +1 or -1 carries nearly the same information, so one may be dropped.

Correlation is not causation. Ice cream sales and drownings rise together because hot weather drives both.

Categorical columns such as device type have no order, so correlation does not apply. Use a **contingency table**, which counts rows in each combination of categories. If the columns are independent, the expected count in cell $(i, j)$ is $E_{ij} = R_i C_j / n$, where $R_i$ and $C_j$ are the row and column totals and $n$ is the grand total. The **chi-square statistic** adds up the scaled misses:

$$\chi^2 = \sum_{i,j} \frac{(O_{ij} - E_{ij})^2}{E_{ij}}$$

**Cramér's V** rescales this to 0 to 1, where 0 means independence and 1 means one column fully determines the other.

Worked example. The table $[[30, 10], [10, 30]]$ has every row and column total equal to 40, so $n = 80$ and each expected count is $40 \cdot 40 / 80 = 20$. Each cell misses by 10, contributing $10^2 / 20 = 5$. The four cells give $\chi^2 = 20$, and $V = \sqrt{20 / 80} = 0.5$.

_Practice:_ [Correlation Matrix](problem:math-correlation-matrix) · [Categorical Association](problem:data-science-categorical-association)

## Estimating with random draws

Some quantities have no tidy formula. **Monte Carlo estimation** replaces the formula with an experiment: draw many random samples, compute the quantity on each one, and average. The typical error, the **standard error**, is

$$\operatorname{SE} = \frac{\hat{\sigma}}{\sqrt{n}}$$

where $\hat{\sigma}$ is the sample standard deviation of the per-draw values. The error falls as $1/\sqrt{n}$, so halving it costs four times the draws.

Worked example. Draw random points in the unit square. The fraction inside the quarter circle estimates $\pi/4$, so four times the fraction estimates $\pi$.

```python
import numpy as np

rng = np.random.default_rng(0)
p = rng.random((10_000, 2))
inside = (p ** 2).sum(axis=1) <= 1
f = 4 * inside.astype(float)
print(round(f.mean(), 4), round(f.std(ddof=1) / np.sqrt(len(f)), 4))
```

Output: `3.1484 0.0164`. With 100 draws the standard error was 0.1785. Going from 100 to 10,000 draws cut it about 11 times, near the predicted 10.

**Rare events** break the plain version. If a fraud happens once in a million payments, a million draws hold about one hit. **Importance sampling** draws from a different distribution $q$ that visits the interesting region often, then weights each draw by $p(x)/q(x)$. The **effective sample size** $n_{\text{eff}} = (\sum_i w_i)^2 / \sum_i w_i^2$ shows how many useful draws remain. Weights of $[10, 0.1, 0.1, 0.1]$ give about 1.06, because one draw dominates.

**Markov chain Monte Carlo** handles targets you can evaluate only up to a constant, such as a Bayesian posterior. A random walk proposes a step and accepts it with probability $\min(1, \tilde{\pi}(x') / \tilde{\pi}(x))$. The unknown constant cancels in that ratio. After **burn-in**, the visited states are draws from the target.

_Practice:_ [Monte Carlo Estimation](problem:data-science-monte-carlo-estimation) · [Importance Sampling](problem:data-science-importance-sampling) · [Markov Chain Monte Carlo](problem:data-science-mcmc-metropolis-hastings)

## Working with tables in pandas

A pandas **Series** is an array with labels, called its **index**. Arithmetic between two Series matches values by label. With `a = {mon: 10, tue: 20, wed: 30}` and `b = {tue: 1, wed: 2, thu: 3}`, `a + b` gives `tue` 21 and `wed` 32. The labels `mon` and `thu` have no partner, so they become `NaN`, pandas' marker for a missing value. A misspelled label therefore gives a silent `NaN`, not an error.

Select by **label** with `.loc` and by **position** with `.iloc`. They agree only while the index is `0, 1, 2, ...`. After a filter or sort, a "wrong rows" bug is usually a label used where a position was meant.

A **boolean mask** is a column of `True` and `False`, one per row. Combine masks with `&`, `|` and `~`, and wrap each comparison in parentheses. Missing values follow their own rule: `NaN > 5` is `False`, so `~(x > 5)` keeps the missing rows while `x <= 5` drops them.

Ties need a rule when ranking. For the values $[90, 80, 80, 70]$ ranked from the top, the `min` method gives $1, 2, 2, 4$, the `dense` method gives $1, 2, 2, 3$, and the `average` method gives $1, 2.5, 2.5, 4$.

_Practice:_ [Series, Index Alignment & Arithmetic](problem:data-science-pandas-series-alignment) · [Label vs Position Selection](problem:data-science-pandas-label-vs-position) · [Boolean Masks & Filtering](problem:data-science-pandas-boolean-filtering) · [Sorting, Ranking & Top-N](problem:data-science-pandas-sorting-ranking) · [Assemble: A First Look at a Dataset](problem:data-science-pandas-assemble-first-look)

## Grouping, joining and reshaping

Most real questions are about groups, such as average salary per department. The pattern is **split-apply-combine**: split the rows by a key, apply a statistic to each group, and combine the results. A z-score inside a group uses that group's own mean and sample standard deviation.

Joins combine tables. An **inner** join keeps keys present on both sides. A **left** join keeps every left row and fills the missing right columns with `NaN`. If a key appears twice on each side, the join produces every pairing, so the row count multiplies. Declare the expected relationship and let the library raise an error when it does not hold.

Dates need parsing before use. The text `03/07/24` means different dates in different countries, so give an explicit format.

Missing values need a plan. Count the holes per column, fill with a group median (extreme values barely move it), and keep an indicator of what was filled.

_Practice:_ [GroupBy & Aggregation](problem:data-science-pandas-groupby-aggregate) · [Merge & Join](problem:data-science-pandas-merge-join) · [Pivot Tables, Crosstabs & Reshaping](problem:data-science-pandas-pivot-crosstab) · [Missing Values: Measure, Fill, Drop](problem:data-science-pandas-missing-values) · [Dates, Resampling & Rolling Windows](problem:data-science-pandas-datetime-resample) · [Assemble: A Monthly Sales Report](problem:data-science-pandas-assemble-monthly-report)

## Common mistakes

- **Reading correlation as cause.** High correlation does not mean changing the feature changes the label. Fix: test causal claims with experiments.
- **Mixing standard deviation defaults.** NumPy's `std` divides by $n$, while pandas' `std` divides by $n-1$. Fix: pick one on purpose and state it.
- **Assuming a join keeps the row count.** A key that appears twice on both sides multiplies rows, and totals double silently. Fix: validate the relationship when you merge.
- **Chained assignment.** `df[mask]["col"] = v` may write to a temporary copy. Fix: use one `df.loc[mask, "col"] = v`.
- **Filling with the global mean.** This flattens differences between groups. Fix: fill with the group median and keep an indicator.

## Check yourself

1. Why does the mean of $[1, 2, 2, 3, 10]$ sit above its median, and what sign of skewness does that suggest?
2. Two categorical columns have $V = 0$. What does that say about their counts, and what does it not say?
3. How many draws do you need to halve a Monte Carlo standard error, compared with the current number?
4. Why does `~(x > 5)` keep rows where `x` is missing, while `x <= 5` does not?
5. A left join turns an integer column into floats. Why, and how do you get integers back?

<details class="answers">
<summary>Show answers</summary>

1. The large value 10 pulls the mean up to 3.6, above the median of 2. That suggests positive skewness, and the computed value is 1.3609.
2. The counts match independence exactly. It does not show why.
3. Four times as many. From 100 draws you need 400.
4. Every ordering comparison with `NaN` is `False`, so `~(x > 5)` is `True` there. `x <= 5` is also `False` on `NaN`, so it drops those rows.
5. `NaN` is a float, so the column becomes float once gaps appear. Fill the gaps, then cast back, for example `fillna(0).astype(int)`.

</details>
