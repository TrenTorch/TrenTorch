# Language Modeling Foundations

## What a language model does

A **language model** gives a probability to the next symbol, given the symbols that came before it. Here a symbol is a single character, which keeps the examples small. The model answers one question: after `th`, how likely is `e`? Chain these answers together and you get a probability for a whole word. You can also run the process the other way and sample new text from the same table.

The simplest model looks back exactly one symbol. It is called a **bigram** model, because it works on pairs of neighbouring symbols.

## Counting bigrams

You learn a bigram model by counting. First add a boundary symbol `.` at the start and at the end of each word. Without it the model never learns how words begin or end.

Take the two words `anna` and `ann`. Wrapped, they become `.anna.` and `.ann.`. Their adjacent pairs are:

- `.anna.`: `.a`, `an`, `nn`, `na`, `a.`
- `.ann.`: `.a`, `an`, `nn`, `n.`

Order the symbols as `itos = ['.', 'a', 'n']`. The boundary comes first, then the sorted characters. Row `i` means "the symbol I just saw", and column `j` means "the symbol that came next". Each cell holds a count of how often that pair appears:

| Previous \ next | `.` | `a` | `n` |
| --------------- | --- | --- | --- |
| `.`             | 0   | 2   | 0   |
| `a`             | 1   | 0   | 2   |
| `n`             | 1   | 1   | 2   |

The total of all cells is 9. A word of length $n$ has $n + 1$ adjacent pairs once wrapped, so the expected total is $(4 + 1) + (3 + 1) = 9$. Use this check whenever you build a count table. It catches most indexing mistakes.

_Practice:_ [Bigram Counts](problem:lm-bigram-counts)

## Turning counts into probabilities

To turn a row of counts into probabilities, divide each cell by the row total. This gives the **maximum-likelihood estimate** (MLE). Row `a` totals 3, so $P(\cdot \mid a)$ is $[1/3,\ 0,\ 2/3]$ for the three columns.

The MLE has one serious flaw. The pair `aa` never occurred, so its probability is exactly 0. A test word that contains `aa` then gets probability 0, and its log is minus infinity. A single unseen pair can make a whole word impossible.

**Laplace smoothing**, also called add-one smoothing, fixes this. Add a small pseudo-count $\alpha$ to every cell before dividing:

$$
P(j \mid i) = \frac{N_{ij} + \alpha}{N_{i\cdot} + \alpha V}
$$

Here $N_{i\cdot}$ is the row total and $V$ is the vocabulary size. With $\alpha = 1$ and $V = 3$, row `a` becomes $[(1+1)/6,\ (0+1)/6,\ (2+1)/6] = [0.333,\ 0.167,\ 0.5]$. The rows still sum to 1. The unseen pair `aa` now has probability $1/6$, not 0.

Smoothing takes some probability from frequent pairs and gives it to unseen ones. A small $\alpha$ trusts the counts. A very large $\alpha$ pushes every row toward uniform. Real systems use better schemes, such as Kneser-Ney smoothing, but the idea is the same.

_Practice:_ [Laplace Smoothing](problem:lm-laplace-smoothing)

## Scoring a model with negative log-likelihood

A model scores a word by the probability it gives to the word's pairs. Multiplying many small probabilities underflows, so we add logarithms instead. The **negative log-likelihood** (NLL) is the average of $-\ln P$ over all pairs. Lower is better.

Score the word `ana` with the smoothed table. Its pairs are `.a`, `an`, `na` and `a.`, with probabilities 0.6, 0.5, 0.2857 and 0.3333. Their penalties are 0.5108, 0.6931, 1.2528 and 1.0986. The mean is 0.8888.

Compare with a model that knows nothing and gives every symbol probability $1/V$. Its NLL is $\ln 3 = 1.0986$. Our 0.8888 beats that bar, and any model worse than $\ln V$ is worse than guessing. The exponential of the NLL is the **perplexity**. Here $e^{0.8888} \approx 2.43$, the effective number of equally likely choices.

_Practice:_ [Average Negative Log-Likelihood](problem:lm-average-nll)

## Generating text by sampling

The same table also generates text. Start in row 0, the boundary. Draw the next symbol from that row. Move to it and repeat. Stop when the boundary is drawn, because that marks the end of a word.

The draw uses **inverse-transform sampling**. Take the cumulative sums of the row. For $[0.5,\ 0.3,\ 0.2]$ they are $[0.5,\ 0.8,\ 1.0]$. A uniform random number $u = 0.6$ falls in $(0.5, 0.8]$, so the draw is index 1. Index $j$ owns a segment of width $p_j$, so it is chosen with probability $p_j$.

_Practice:_ [Sampling Words from a Bigram Model](problem:lm-sampling-words)

## Longer context

A trigram model looks back two symbols. It estimates $P(c \mid a, b)$ from counts of triples, with the same smoothing as before. Longer context makes predictions sharper. After "of", almost anything can follow. After "cup of", "tea" and "coffee" are likely.

The cost is data. With $V = 30{,}000$ words, a bigram model has $V$ contexts and a trigram model has $V^2 = 900{,}000{,}000$. A corpus cannot show most of them even once, so most counts are zero. This is the **data sparsity** problem. At word level, each sentence gets two `<s>` markers at the start and one `</s>` at the end.

_Practice:_ [Trigram Models & Longer Context](problem:lm-trigram-next-word)

## The neural view

A neural model learns the same table instead of counting it. Use a weight matrix $W$ of shape $V \times V$. Row $x$ of $W$ holds the **logits** (unnormalised scores) for the symbols that follow $x$. A softmax turns each row into probabilities.

Start with $W = 0$. Every row then gives probability $1/V$, so the loss is $\ln V$. Gradient descent lowers the loss by changing $W$. For one pair $(x, y)$, the gradient of the loss with respect to row $x$ is $p - e_y$, where $p$ is the softmax output and $e_y$ is the one-hot vector for $y$.

Worked step, with $V = 3$, the pair $(a, n)$ and learning rate 1. The gradient for row `a` is $(1/3,\ 1/3,\ 1/3) - (0,\ 0,\ 1) = (1/3,\ 1/3,\ -2/3)$. The update subtracts it, so row `a` becomes $(-1/3,\ -1/3,\ 2/3)$. The softmax of that row is $(0.212,\ 0.212,\ 0.576)$. The probability of `n` rose from $1/3$ to $0.576$, and the loss for the pair fell from 1.0986 to 0.5514. The update raised the score of the symbol that actually followed and lowered the others.

With enough training, each softmax row matches the counts from the earlier questions. The same loss and update rule later scale to transformers.

_Practice:_ [Bigram Neural Network](problem:lm-bigram-neural-net)

## Common mistakes

- **Forgetting the boundary symbol.** The model then never learns how words start or stop. Wrap every word as `.` + word + `.`.
- **Mixing up rows and columns.** Rows are the previous symbol and columns are the next symbol. Check that the total equals the sum of $(\text{length} + 1)$ over all words.
- **Normalising the whole matrix.** Each row must sum to 1 on its own. Divide each row by its own total, not by the grand total.
- **Multiplying probabilities.** Long products underflow to zero. Sum the logs and divide by the number of pairs.
- **Clipping zero probabilities to hide infinity.** An infinite NLL is an honest signal that a pair is missing. Smooth the counts instead.
- **Treating $\alpha$ as free.** A large $\alpha$ flattens the model toward uniform. Choose $\alpha$ on held-out words, not on the training words.

## Check yourself

1. Why does the bigram table need the boundary symbol, and what does the count `.a` tell you?
2. Using the counts for row `a` above, what is $P(n \mid a)$ with add-one smoothing?
3. What is the NLL of a uniform model over $V$ symbols, and why is that number a useful baseline?
4. In inverse-transform sampling, why is index $j$ drawn with probability exactly $p_j$?
5. Why does a trigram model need far more data than a bigram model with the same vocabulary?
6. After one gradient step from $W = 0$ with $V = 3$, what happens to $P(n \mid a)$, and why?

<details class="answers">
<summary>Show answers</summary>

1. The boundary lets word starts and ends become ordinary pairs. The count `.a` is the number of words that begin with the letter `a`.
2. $(2 + 1) / (3 + 3) = 0.5$.
3. It is $\ln V$, the score of a model that knows nothing. A useful model should beat it, and a model that does worse is worse than guessing.
4. The segment for index $j$ has width $p_j$. A uniform random number lands in that segment with probability $p_j$.
5. A trigram model has $V^2$ possible contexts instead of $V$. Most of them are never seen in a finite corpus, so most counts are zero.
6. It rises from $1/3$ to about $0.576$. The update raises the logit of the symbol that followed and lowers the logits of the others.

</details>
