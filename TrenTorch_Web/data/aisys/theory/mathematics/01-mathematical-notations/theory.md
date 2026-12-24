# Mathematical Notations

Papers use a small set of symbols again and again. Most of them are shorthand for things you already do in code: a loop, a list, a comparison. This chapter covers the five notations that appear most often in the rest of the site: the sum sign, the product sign, factorials and binomial coefficients, sets and functions, and Big-O.

## Sums: a loop that adds

The symbol $\sum$ (capital sigma) means "add a value for every index in a range":

$$\sum_{i=1}^{5} i = 1 + 2 + 3 + 4 + 5 = 15$$

Both ends of the range are included. The expression to the right of $\sum$ is the loop body, and the letter under and over the sign are the loop's start and end.

Almost every loss function is a sum. Mean squared error over $n$ points is

$$\frac{1}{n} \sum_{i=1}^{n} (y_i - \hat{y}_i)^2$$

That is a loop that squares each error, adds them up, and divides by the count.

An empty range gives $0$. Adding nothing leaves the total unchanged, so $0$ is the identity for addition.

```python
def summation(f, lo, hi):
    total = 0
    for i in range(lo, hi + 1):  # hi is included; Python's range is not
        total += f(i)
    return total

print(summation(lambda i: i, 1, 5))  # 15
print(summation(lambda i: i, 5, 1))  # 0, an empty range
```

NumPy's `.sum()` does the same accumulation in one vectorized call. The loop is the meaning; the library call is the speed.

_Practice:_ [Summation (Σ)](problem:math-summation-notation)

## Products: a loop that multiplies

The symbol $\prod$ (capital pi) follows the same pattern with multiplication:

$$\prod_{i=1}^{4} i = 1 \times 2 \times 3 \times 4 = 24$$

The empty product is $1$, because $1$ is the identity for multiplication. If it were $0$, every product would collapse to zero.

Products matter because independent events multiply. If a model gives each of $n$ independent examples a probability $p(x_i)$, the probability of the whole dataset is $\prod_{i=1}^{n} p(x_i)$.

Products of many small numbers break in floating point. Take 400 examples, each with probability $0.1$. The true product is $10^{-400}$, which is smaller than the smallest positive 64-bit float. In Python, `0.1 ** 400` gives `0.0`. The log of the product is a sum instead:

$$\log \prod_{i=1}^{400} 0.1 = \sum_{i=1}^{400} \log 0.1 = 400 \times (-2.302585) = -921.034$$

That number is easy to store. This is why ML code works with log-likelihoods. A log turns a product into a sum without changing which model scores highest.

_Practice:_ [Product (∏)](problem:math-product-notation)

## Factorials and binomial coefficients

The factorial $n!$ is the product of the whole numbers from $1$ to $n$. It counts the ways to arrange $n$ distinct items in a row: $5! = 120$.

The binomial coefficient $\binom{n}{k}$, read "n choose k", counts the ways to pick an unordered group of $k$ items from $n$:

$$\binom{n}{k} = \frac{n!}{k!\,(n-k)!}$$

Take $\binom{5}{2}$. There are $5! = 120$ ordered arrangements. Each chosen pair can be ordered in $2! = 2$ ways, and the three left-over items in $3! = 6$ ways. Divide out both: $120 / (2 \times 6) = 10$.

Two more values: $\binom{10}{3} = 120$, and $\binom{3}{5} = 0$ because you cannot pick 5 items from 3. Python's `math.comb` returns the same values.

This is the counting term in the binomial distribution. The chance of exactly $k$ heads in $n$ flips of a coin with heads-probability $p$ is $\binom{n}{k} p^k (1-p)^{n-k}$. For $n = 10$, $k = 3$, $p = 0.5$ the answer is $120 / 1024 = 0.1171875$.

_Practice:_ [Factorial & Binomial Expansion](problem:math-factorial-and-binomial-coefficient)

## Sets and functions

Three symbols do most of the work here:

- $x \in \mathbb{R}^n$ means $x$ is a vector of $n$ real numbers. A type hint like `x: np.ndarray` says the same thing in code.
- $A \subseteq B$ means every element of $A$ is also in $B$.
- $f: \mathbb{R}^n \to \mathbb{R}^m$ means $f$ takes a vector of $n$ numbers and returns a vector of $m$ numbers.

The symbol $\operatorname{argmax}$ is the one to learn carefully. $\operatorname{argmax}_i f(i)$ is the **index** that gives the largest value, not the largest value itself. For example:

```python
import numpy as np

probs = [0.1, 0.7, 0.2]
print(int(np.argmax(probs)))  # 1: the index of 0.7
```

A classifier predicts $\operatorname{argmax}_c \, p(c \mid x)$, the class with the highest probability. If two entries tie, `np.argmax` returns the first one.

_Practice:_ [Set & Function](problem:math-set-and-function-notation)

## Big-O: how cost grows

Big-O describes how cost grows with input size $n$. It ignores constant factors and lower-order terms. Write $f(n) = O(g(n))$ when $f(n)$ stays below some fixed multiple of $g(n)$ for large enough $n$. So $3n^2 + 5n$ is $O(n^2)$.

Two numbers make the idea concrete. Searching an unsorted list of $10^6$ items takes up to $10^6$ comparisons, which is $O(n)$. Binary search on a sorted list takes at most $\lceil \log_2 10^6 \rceil = 20$ comparisons, which is $O(\log n)$.

A loop nested inside another loop over the same data is $O(n^2)$. For $n = 1000$ that is $1{,}000{,}000$ steps. For $n = 2000$ it is $4{,}000{,}000$ steps, four times as many. Doubling the input quadruples the work.

Attention in a transformer compares every token with every other token. That is why its cost grows like $n^2$ in the sequence length. Big-O tells you the shape of the curve, not the time on your machine. Use a profiler for that.

_Practice:_ [Asymptotic Big-O](problem:math-big-o-notation)

## Common mistakes

- **Treating the upper limit as exclusive.** Summation and product bounds are inclusive. In Python, use `range(lo, hi + 1)`, not `range(lo, hi)`.
- **Multiplying small probabilities directly.** Large products underflow to `0.0`. Sum the logs instead.
- **Reading $\operatorname{argmax}$ as the maximum value.** It returns the index. Use `np.argmax` for the index and `np.max` for the value.
- **Confusing $\binom{n}{k}$ with $n^k$.** Binomial coefficients ignore order, so they are smaller. Check small cases by listing them.
- **Reading Big-O as a time estimate.** An $O(n)$ algorithm can be slower than an $O(n^2)$ one for small $n$ because the constant factors differ. Measure before you decide.

## Check yourself

1. Write $\sum_{i=2}^{4} i^2$ as an explicit sum and compute it.
2. What does $\prod_{i=1}^{0} i$ equal, and why?
3. How many ways are there to choose 3 students from 6 for a committee, ignoring order?
4. For $x = [2, 9, 9, 4]$, what is $\operatorname{argmax}_i x_i$ according to NumPy?
5. An algorithm does $5n + 100$ steps. Which Big-O class does it belong to, and why do the 5 and 100 not matter?

<details class="answers">
<summary>Show answers</summary>

1. $2^2 + 3^2 + 4^2 = 4 + 9 + 16 = 29$.
2. It equals $1$. An empty product is the identity for multiplication. Multiplying by $0$ would be wrong.
3. $\binom{6}{3} = 20$.
4. Index $1$. Both $x_1 = 9$ and $x_2 = 9$ are the maximum, and `np.argmax` returns the first one.
5. $O(n)$. As $n$ grows, the $5n$ term dominates the constant $100$, and the constant factor $5$ does not change the growth rate.

</details>
