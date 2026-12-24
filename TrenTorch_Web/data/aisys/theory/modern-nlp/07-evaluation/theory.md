# Evaluation Metrics

## Scoring choices by likelihood

Many benchmarks ask a model to pick one answer from several. A language model does not output a letter. It assigns probabilities to text. So each candidate is scored by the sum of its token log-probabilities, and the highest score wins.

That sum favors short answers, because each extra token multiplies in another probability below 1. Normalizing by length, which is the mean log-probability, fixes that. But the two choices can pick different winners. Take "Paris" with one token at total log-probability $-0.5$, and "The capital city is Paris" with six tokens at $-0.2$ each, totalling $-1.2$. The sum picks "Paris" because $-0.5 > -1.2$. The mean picks the long answer because $-0.2 > -0.5$. The normalization is part of the benchmark, and it can change which model wins.

_Practice:_ [Multiple-Choice Likelihood Scoring](problem:lm-multiple-choice-scoring)

## Exact match and token F1

For short answers, **exact match** asks whether the prediction equals the reference. Before comparing, both sides are normalized: lowercased, punctuation and articles removed, whitespace collapsed. Then "The Eiffel Tower." and "eiffel tower" match.

Exact match is all or nothing. **Token F1** gives partial credit. Let $P$ be precision (the share of predicted tokens that are correct) and $R$ be recall (the share of reference tokens that were found). Take the prediction "big red apple" and the reference "red apple". The overlap is 2 tokens, so $P = 2/3$ and $R = 1$. Then $F_1 = 2PR/(P+R) = 0.8$. Overlap counts repeated words only up to their count in the reference, so repeating a correct word does not help.

_Practice:_ [Exact Match & Token F1](problem:lm-exact-match-normalization)

## BLEU for whole sentences

For a full sentence, **BLEU** measures n-gram overlap with a reference. Each candidate n-gram is credited at most as often as it appears in the reference. This clipping stops a repeated word from scoring. Take the candidate "the the the the" and the reference "the cat is on the mat". The reference contains "the" twice, so the clipped count is 2 out of 4 candidate words. The unigram precision is $0.5$, not 1.

Precision alone rewards short outputs. So a **brevity penalty** applies when the candidate length $c$ is at most the reference length $r$: $\text{BP} = e^{1 - r/c}$. For $c = 4$ and $r = 6$ it is $e^{-0.5} = 0.6065$. The score is BP times the geometric mean of the precisions for $n = 1$ to $4$. A zero at any order makes the whole mean zero, so short sentences need smoothing.

_Practice:_ [BLEU](problem:lm-bleu-score)

## ROUGE for recall

Summarization cares about coverage, so **ROUGE** is recall-oriented. **ROUGE-N** counts overlapping n-grams, and its recall is the clipped count of reference n-grams found in the candidate, divided by the total reference n-grams. **ROUGE-L** uses the **longest common subsequence** (LCS). These are words in the same order, not necessarily adjacent.

Take the reference "the cat sat on the mat" and the candidate "the cat on the mat". The LCS is "the cat on the mat", with length 5. Recall is $5/6 = 0.8333$, precision is $5/5 = 1$, and the F1 is $0.9091$. The candidate lost "sat" but kept the order of the rest.

_Practice:_ [ROUGE](problem:lm-rouge-scores)

## Pass@k for sampled code

Code and math have a checker, so each attempt is right or wrong. If you sample $n$ attempts and $c$ pass, the probability that a random subset of $k$ attempts contains at least one pass is

$$
\text{pass@}k = 1 - \frac{\binom{n-c}{k}}{\binom{n}{k}}
$$

Take $n = 10$, $c = 1$ and $k = 3$. The number of subsets of 3 with no pass is $\binom{9}{3} = 84$, out of $\binom{10}{3} = 120$. So pass@3 is $1 - 84/120 = 0.3$. This estimator is unbiased and uses every sample. Drawing exactly $k$ samples per problem would be noisier.

_Practice:_ [Pass@k Estimation](problem:lm-pass-at-k)

## Calibration

**Calibration** asks whether confidence means anything. If a model says 90% sure, is it right about 90% of the time? Group predictions into bins by confidence. In each bin, compare the average confidence with the accuracy. The **expected calibration error** (ECE) is the average gap, weighted by each bin's share of predictions.

Take four predictions with confidences $0.9, 0.9, 0.6, 0.6$ and outcomes $1, 0, 1, 0$. The 0.9 bin has accuracy 0.5, a gap of 0.4, and half the predictions. The 0.6 bin has accuracy 0.5, a gap of 0.1, and half the predictions. So ECE is $0.5 \times 0.4 + 0.5 \times 0.1 = 0.25$. The **Brier score** is the mean squared error between confidence and outcome, here $0.335$. A model that always predicts the base rate also has ECE 0, so read calibration together with accuracy.

_Practice:_ [Calibration & ECE](problem:lm-calibration-error)

## Common mistakes

- **Comparing likelihood scores across different normalizations.** Sum and mean can pick different winners. Report which one you used.
- **Scoring exact match without normalizing.** Case and punctuation then count as errors. Apply the same normalization to both sides.
- **Reading BLEU without its settings.** Short sentences can drop to zero, and scores change with tokenization. Use a standard implementation and state the tokenizer and smoothing.
- **Copying the source to get a good ROUGE.** High overlap can mean copying. Add a faithfulness check for summaries.
- **Estimating pass@k from exactly $k$ samples.** That is noisier. Sample $n \geq k$ and use the unbiased estimator.
- **Reporting ECE without its bin count.** ECE depends on the number of bins, so always state `n_bins`.

## Check yourself

1. Why can sum and mean scoring pick different answers for the same two options?
2. Why does the BLEU clipping stop "the the the the" from scoring well?
3. In the ROUGE example, why is precision 1 but recall only $0.8333$?
4. For $n = 10$, $c = 1$ and $k = 3$, why is pass@3 0.3?
5. Why is ECE 0 for a model that always predicts the base rate?
6. Why is the brevity penalty needed when precision is already computed?

<details class="answers">
<summary>Show answers</summary>

1. Sum favors short answers because every token lowers the total. Mean removes that length bias, so the winner can change.
2. The reference has "the" only twice, so only 2 of the 4 candidate copies are credited. The precision is $0.5$, not 1.
3. Every word in the candidate is in the reference, so precision is 1. The reference has 6 words and the candidate found 5 of them, so recall is $5/6$.
4. There are $\binom{10}{3} = 120$ subsets of size 3. Of these, $\binom{9}{3} = 84$ avoid the single pass, so $1 - 84/120 = 0.3$.
5. It gives every example the same confidence, equal to the base rate. That single bin's accuracy matches its confidence, so the gap is zero.
6. Precision alone gives a high score to a very short candidate that repeats safe words. The penalty lowers the score when the candidate is shorter than the reference.

</details>
