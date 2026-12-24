# Probability and Statistics

A model's output is a probability. Its training loss is an average over probabilities. Its evaluation is a claim about a population from a sample. This chapter covers the tools for all of it: random variables and counting, joint and conditional probability, the summary statistics, likelihood, the information measures used in losses, and the tests used to decide whether a result is real.

## Random variables and counting

A **random variable** $X$ takes values according to a distribution. A discrete one has a probability mass function (PMF): $p(x) = P(X = x)$. The values sum to $1$. A binomial variable counts successes in $n$ independent trials with success probability $p$. For $n = 10$ and $p = 0.5$, its mean is $np = 5$ and its variance is $np(1-p) = 2.5$.

The number of ordered arrangements of $k$ items from $n$ is $P(n,k) = n!/(n-k)!$. Choosing an unordered group is $\binom{n}{k}$. For $n = 5$ and $k = 3$, $P(5,3) = 60$ and $\binom{5}{3} = 10$. Each unordered group corresponds to $3! = 6$ orderings.

_Practice:_ [Random Variables & Distributions](problem:math-random-variables-distributions)

_Practice:_ [Permutations & Combinations](problem:math-combinatorics)

## Joint, conditional and Bayes

A **joint** distribution gives $P(X, Y)$. Summing across one variable gives a **marginal**. Take this table, with rain and traffic:

|       | Bad traffic | Good traffic | Total |
| ----- | ----------- | ------------ | ----- |
| Rain  | 0.25        | 0.15         | 0.40  |
| Dry   | 0.05        | 0.55         | 0.60  |
| Total | 0.30        | 0.70         | 1     |

The **conditional** probability is $P(B \mid A) = P(A, B) / P(A)$. Given rain, the chance of bad traffic is $0.25 / 0.40 = 0.625$. Variables are **independent** when $P(X, Y) = P(X) P(Y)$ for every pair. Here $0.25 \neq 0.40 \times 0.30 = 0.12$, so rain and traffic are not independent.

**Bayes' theorem** flips a conditional: $P(A \mid B) = P(B \mid A) P(A) / P(B)$. A disease with prevalence $0.01$, a test with sensitivity $0.9$, and a false-positive rate of $0.05$ gives $P(\text{disease} \mid +) = 0.009 / (0.009 + 0.0495) = 0.154$. Most positives are false here, because the disease is rare.

_Practice:_ [Joint Distributions & Independence](problem:math-joint-distributions-independence)

_Practice:_ [Conditional Probability & Bayes' Theorem](problem:math-conditional-probability-bayes)

## Expectation, variance and the Gaussian

The **expectation** $E[X]$ is the probability-weighted average. For a fair six-sided die, $E[X] = 3.5$. The **variance** $\text{Var}(X) = E[(X - E[X])^2]$ measures spread. For the die it is $2.9167$. **Covariance** $\text{Cov}(X, Y) = E[(X - E X)(Y - E Y)]$ is positive when the two variables tend to lie on the same side of their means. Independent variables have covariance $0$, though the reverse is not always true.

The **Gaussian** (normal) density is

$$f(x) = \frac{1}{\sigma\sqrt{2\pi}} \exp\!\left(-\frac{(x-\mu)^2}{2\sigma^2}\right)$$

It peaks at $\mu$. About $68.3\%$ of its mass lies within one standard deviation $\sigma$ of $\mu$. At the mean, with $\sigma = 1$, $f = 0.399$. That is a density, not a probability: a single point has probability zero.

_Practice:_ [Expectation, Variance & Covariance](problem:math-expectation-variance-covariance)

_Practice:_ [Gaussian Distribution](problem:math-probability-gaussian-distribution)

## Sampling and likelihood

To learn a distribution you draw samples, and sample means cluster around the true mean.

**Likelihood** reuses the same formula with the roles swapped. The probability of data $x$ given parameters $\theta$ is $P(x \mid \theta)$. The likelihood is the same expression viewed as a function of $\theta$ with the data fixed. For 8 heads in 10 flips of a coin with heads-probability $\theta$:

$$L(\theta) = \binom{10}{8} \theta^8 (1-\theta)^2$$

$L(0.5) = 45 / 1024 = 0.0439$, while $L(0.8) = 0.302$. The value $\theta = 0.8$ explains the data far better, and it is also the maximum likelihood estimate, the observed fraction of heads. Code therefore sums log-likelihoods instead of multiplying probabilities.

_Practice:_ [Sampling & Estimating Distributions](problem:math-sampling-estimating-distribution)

_Practice:_ [Likelihood & Estimation](problem:math-likelihood-estimation)

## Information: entropy and divergence

**Entropy** $H(P) = -\sum_i p_i \log_2 p_i$ measures the average surprise in bits. A fair coin has $H = 1$ bit. A fair four-sided die has $H = 2$ bits. The distribution $[0.5, 0.25, 0.25]$ has $H = 1.5$ bits. A certain outcome has $H = 0$.

**Cross-entropy** $H(p, q) = -\sum_i p_i \log q_i$ is the average cost of coding data from $p$ using a model $q$. A classification label is one-hot. If the true class is 1 and the model says $q = [0.2, 0.7, 0.1]$, the loss is $-\log_2 0.7 = 0.515$ bits, or $-\ln 0.7 = 0.357$ nats in the natural-log form most libraries use. Cross-entropy can never be below $H(p)$.

**KL divergence** $\text{KL}(p \parallel q) = H(p, q) - H(p)$ is the extra cost of using $q$ instead of $p$. For $p = [0.5, 0.5]$ and $q = [0.9, 0.1]$, $H(p, q) = 1.737$ and $H(p) = 1$, so $\text{KL} = 0.737$ bits. Reversing the arguments gives $0.531$. KL is not symmetric, so it is a divergence and not a distance.

**Mutual information** $\text{MI}(X; Y) = \text{KL}(P(X,Y) \parallel P(X)P(Y))$ measures how far the joint table is from independence. For the rain table above, $\text{MI} = 0.251$ bits. It is zero only for independent variables, and it catches nonlinear dependence that correlation can miss.

_Practice:_ [Entropy](problem:math-entropy)

_Practice:_ [Cross-Entropy](problem:math-cross-entropy)

_Practice:_ [KL Divergence](problem:math-kl-divergence)

_Practice:_ [Mutual Information](problem:math-mutual-information)

## Confidence intervals and the bootstrap

A sample mean is an estimate that changes with each sample. The **standard error** is $\text{SEM} = s / \sqrt{n}$, where $s$ is the sample standard deviation. For the sample $[4.1, 4.5, 3.9, 4.4, 4.2]$ the mean is $4.22$, $s = 0.239$, and $\text{SEM} = 0.107$. With $n - 1 = 4$ degrees of freedom the 95% critical value is $t = 2.776$. The interval is $4.22 \pm 2.776 \times 0.107 = (3.92, 4.52)$.

Use the **bootstrap** when no simple formula exists, such as for a median. Resample with replacement, recompute the statistic, and repeat. The middle 95% of the results is the interval. With NumPy's `default_rng(0)` and 1000 resamples on the same five numbers, the interval is $(4.04, 4.40)$. It is an approximation, and it is less reliable for very small samples.

_Practice:_ [Confidence Intervals](problem:math-confidence-interval)

_Practice:_ [Bootstrap Confidence Intervals](problem:math-bootstrap-confidence-intervals)

## Hypothesis tests, A/B tests and p-values

A test asks how surprising the data would be if there were no real difference. For two groups with samples $a$ and $b$, Welch's $t$ is $t = (\bar a - \bar b) / \sqrt{s_a^2/n_a + s_b^2/n_b}$. On the sample data $[52, 55, 49, 58, 51, 50, 54]$ and $[48, 47, 50, 46, 49, 51, 45]$, $t = 3.27$ with about $10.6$ degrees of freedom, and the two-sided p-value is about $0.008$.

A/B tests use the same idea for proportions. With 120 conversions out of 1000 for variant A and 150 out of 1000 for B, the pooled rate is $0.135$, the standard error is $0.0153$, and $z = 1.96$. The two-sided p-value is $0.0496$.

A p-value is not the probability that the null hypothesis is true. It is the chance of data this extreme if the null were true. A threshold of $\alpha = 0.05$ allows about one false positive in twenty tests when nothing is real. Run 100 such tests and you expect about 5 false positives. The chance of at least one is $1 - 0.95^{100} = 0.994$. The Bonferroni correction divides $\alpha$ by the number of tests, here $0.0005$.

_Practice:_ [Hypothesis Testing](problem:math-hypothesis-testing-t-test)

_Practice:_ [A/B Testing](problem:math-ab-testing)

_Practice:_ [Significance & p-Values](problem:math-statistical-significance-p-values)

## Common mistakes

- **Reading a p-value as the chance the result is false.** It measures how surprising the data is if the null hypothesis holds.
- **Multiplying probabilities of dependent events.** Check independence first. In the rain table, $0.25 \neq 0.12$.
- **Ignoring the base rate in Bayes.** A 90% accurate test on a 1% condition still gives mostly false positives.
- **Calling a density a probability.** For continuous variables, $f(x)$ can exceed $1$. Only areas are probabilities.
- **Using the wrong logarithm.** Entropy in bits uses $\log_2$. Frameworks often use natural logs. Compare values only in the same unit.

## Check yourself

1. How many ways can you pick a committee of 4 from 9 people?
2. In the rain table, what is $P(\text{rain} \mid \text{bad traffic})$?
3. What is the entropy, in bits, of a fair coin?
4. A 95% confidence interval for a mean is $(3, 5)$. Does a single new sample fall in that interval with probability 0.95?
5. You run 20 tests at $\alpha = 0.05$ with no real effect. About how many false positives do you expect, and what is the Bonferroni threshold?

<details class="answers">
<summary>Show answers</summary>

1. $\binom{9}{4} = 126$.
2. $0.25 / 0.30 = 0.833$.
3. $H = -2 \times 0.5 \log_2 0.5 = 1$ bit.
4. No. The 95% describes the procedure. About 95% of intervals built this way contain the true mean, but this one either does or does not.
5. About $20 \times 0.05 = 1$ false positive. The Bonferroni threshold is $0.05 / 20 = 0.0025$.

</details>
