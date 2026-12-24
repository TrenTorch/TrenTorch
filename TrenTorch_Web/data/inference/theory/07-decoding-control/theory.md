# Decoding Control

## From logits to a token

At every step the model outputs one number per word in its vocabulary. These numbers are called **logits**. A logit is a raw score: bigger means more likely, and it can be negative. Llama 3 has 128,256 tokens in its vocabulary, so every step produces a vector of 128,256 logits.

**Softmax** turns logits $z_i$ into probabilities that are positive and add up to 1:

$$p_i = \frac{e^{z_i}}{\sum_j e^{z_j}}$$

The model's job ends here. **Decoding** is everything that happens next: how to pick one token from $p$. The pipeline in most engines has the same shape, though the order of the middle steps differs:

1. Edit the logits of tokens that were already generated (penalties).
2. Divide the logits by a temperature.
3. Convert to probabilities with softmax.
4. Remove unlikely tokens (top-$k$, top-$p$, min-$p$), then renormalise.
5. Draw one token at random from what is left. Greedy decoding replaces steps 2 to 5 with "take the largest logit".

Two failure modes pull in opposite directions. Greedy decoding is deterministic and tends to loop, repeating the same phrase. Sampling from the full distribution is varied, but it eventually picks a token that the model itself thought was nearly impossible, and the text drifts. Each control in this chapter moves you between those two failures. Measure before you tune.

## Temperature

Temperature $T$ divides the logits before softmax:

$$p_i(T) = \frac{e^{z_i/T}}{\sum_j e^{z_j/T}}$$

Why this form is useful: take the ratio of two probabilities. The sum in the denominator cancels, and what remains is

$$\frac{p_i}{p_j} = e^{(z_i - z_j)/T}$$

So the gap between two logits sets how much more likely one token is than the other, and $T$ scales that gap. At $T = 0.5$ every gap counts double, so the leader pulls away. At $T = 2$ every gap counts half, so the distribution flattens.

Take logits $[4, 3, 2, 1, 0]$:

| $T$ | $p_1$ | $p_2$ | $p_3$ | $p_4$ | $p_5$ | Entropy (bits) |
| --- | ----- | ----- | ----- | ----- | ----- | -------------- |
| 0.5 | 0.865 | 0.117 | 0.016 | 0.002 | 0.000 | 0.66           |
| 1   | 0.636 | 0.234 | 0.086 | 0.032 | 0.012 | 1.44           |
| 2   | 0.429 | 0.260 | 0.158 | 0.096 | 0.058 | 2.01           |

**Entropy** is a single number for how spread out a distribution is: 0 bits means one token has all the probability, and $\log_2 5 = 2.32$ bits means five equally likely tokens. The table shows it rising with $T$.

The two limits are worth knowing. As $T \to 0$ the largest logit takes all the probability and sampling becomes greedy. That is why vLLM's documentation says a temperature of zero means greedy sampling, and why Hugging Face asks for `do_sample=False` instead: neither divides by zero. As $T \to \infty$ every $z_i/T$ goes to 0 and the distribution becomes uniform: with $T = 100$ the five probabilities above are 0.204, 0.202, 0.200, 0.198 and 0.196.

An equivalent view: temperature raises every probability to the power $1/T$ and renormalises, $p_i(T) \propto p_i^{1/T}$. For $T = 2$ that is a square root. Applying it to the $T = 1$ row gives exactly the $T = 2$ row.

Temperature never changes the order of the tokens. The most likely token stays the most likely at any $T > 0$. It only changes how much of a lead it has.

## Why the tail must be cut

With a 128,256 token vocabulary, most tokens are nonsense at any given position. Each one has a tiny probability, but there are very many of them. Suppose that together they hold a **tail** of only 2% of the probability. One step then has a 2% chance of drawing from the tail. Over a reply of $n$ tokens the chance of at least one tail token is $1 - 0.98^n$:

| Reply length $n$ | At least one tail token (tail mass 2%) | (tail mass 1%) |
| ---------------- | -------------------------------------- | -------------- |
| 50               | 63.6%                                  | 39.5%          |
| 200              | 98.2%                                  | 86.6%          |
| 1,000            | 100.0%                                 | 100.0%         |

So with pure sampling, a long reply almost surely contains several tokens the model considered very unlikely. One such token can derail the sentence, and every later token is conditioned on it. That is the argument for truncation: remove the tail, then sample. The question is how to decide where the tail starts. Top-$k$, top-$p$ and min-$p$ are three different answers.

## Measuring repetition and diversity

You cannot tune what you cannot measure, and "sounds repetitive" is not a number. An **$n$-gram** is a run of $n$ consecutive tokens.

$$\text{distinct-}n = \frac{\text{unique } n\text{-grams}}{\text{total } n\text{-grams}}$$

For tokens `a b a b a b` there are 5 bigrams and only 2 unique ones (`ab`, `ba`), so distinct-2 is 0.4. Healthy prose scores near 1 for larger $n$.

For a set of samples there are two numbers and they answer different questions. Averaging each sample's score measures looping inside replies. Pooling all n-grams before dividing (corpus distinct-$n$) also drops when different replies are copies of each other.

```python
def distinct(tokens, n):
    grams = [tuple(tokens[i:i + n]) for i in range(len(tokens) - n + 1)]
    return len(set(grams)) / len(grams)

loop = ("the cat sat on the mat . " * 8).split()
prose = "the cat sat on the mat while a dog barked at the rain and the moon rose over quiet hills".split()
for name, t in (("loop", loop), ("prose", prose)):
    print(name, len(t), [round(distinct(t, n), 3) for n in (1, 2, 3)])
```

This prints `loop 56 [0.107, 0.127, 0.13]` and `prose 20 [0.85, 1.0, 1.0]`. The loop reuses 6 distinct words 56 times, so distinct-1 is $6/56$.

One trap: distinct-1 falls as text gets longer, because a vocabulary of fixed size must repeat. Compare scores only between texts of similar length, such as every reply cut to the same number of tokens.

_Practice:_ [Repetition & Diversity Metrics](problem:lm-repetition-diversity-metrics)

## Top-p (nucleus) sampling

Top-$k$ keeps the $k$ most likely tokens. A fixed $k$ is wrong in both directions: when the model is certain, $k = 50$ admits 49 bad tokens, and when a hundred words are all reasonable, $k = 5$ discards most of them. **Top-$p$** adapts: sort by probability, keep the smallest prefix whose total reaches $p$, renormalise.

For probabilities $[0.50, 0.25, 0.15, 0.07, 0.03]$ and $p = 0.8$: the running totals are $0.50, 0.75, 0.90$, so three tokens survive and become $[0.556, 0.278, 0.167]$.

The token that crosses the threshold is **included**, so the set is never empty. Compare with a small tolerance, because a running sum of $0.1 + 0.2$ is not exactly $0.3$.

::figure truncation | Top-k counts tokens, top-p counts probability mass, min-p compares against the leader.

Top-$p$ was introduced as nucleus sampling by Holtzman and co-authors, who argued that the reliable part of a distribution, the nucleus, changes in size from step to step, so a rule based on mass fits it better than a fixed count.

_Practice:_ [Top-p Sampling](problem:lm-top-p-nucleus-sampling)

## Min-p sampling

**Min-$p$** keeps every token with $p_i \ge \text{min\_p} \times p_{\max}$. The bar moves with the model's confidence. With `min_p = 0.1`, a leader at 0.9 sets a bar of 0.09, while a leader at 0.05 sets a bar of 0.005.

Top-$p$ has a weakness on flat distributions: to collect 90% of the mass it must admit a long tail, and the tail grows as temperature rises. Min-$p$ keeps rejecting tokens that are far less likely than the best one. The min-$p$ paper reports its gains over top-$p$ at higher temperatures, including on a creative-writing benchmark.

::figure filters-hot | One eight-word distribution under three settings. At temperature 1, top-p 0.9 keeps 4 words. At temperature 2 the distribution is flatter, so top-p 0.9 keeps 6, while min-p 0.2 keeps 5 because it only asks that a word reach 0.2 of the leader's probability.

### Min-p in logit space

Use the ratio from the temperature section. A token is kept when $p_i/p_{\max} \ge m$, which is the same as

$$z_{\max} - z_i \le T \ln(1/m)$$

So min-$p$ keeps every token whose logit is within a fixed **gap** of the leader's logit. With $m = 0.1$ the gap is $\ln 10 = 2.30$ at $T = 1$ and $4.61$ at $T = 2$. With $m = 0.05$ it is 3.00 and 5.99. The gap is the same for every step, whatever the vocabulary looks like. Top-$p$ has no such fixed rule, because the number of tokens it needs depends on the whole shape of the distribution.

### A toy experiment: how many tokens survive

Real logits are not Zipf-shaped, so treat this as a toy. Let the token at rank $r$ have logit $-s \ln r$, which gives probabilities proportional to $r^{-s}$, over 128,256 tokens, with $s = 1.5$. Count the survivors:

| Temperature | Top-p 0.9 keeps | Min-p 0.1 keeps | Probability of the leader |
| ----------- | --------------- | --------------- | ------------------------- |
| 0.7         | 5               | 2               | 0.654                     |
| 1.0         | 56              | 4               | 0.384                     |
| 1.5         | 37,342          | 9               | 0.081                     |
| 2.0         | 85,862          | 21              | 0.014                     |

At $T = 1.5$ top-$p$ has to include 37,342 tokens to reach 90%, because the tail is so heavy that it holds most of the mass. Min-$p$ keeps 9 (a token counts only if it is strictly above the line, 0.1 times the leader; the tenth token sits exactly on it). The reason is the gap above: min-$p$ only looks at how close a token is to the leader, and does not care how many tokens sit far below. Top-$p$ and top-$k$ become unsafe at high temperature, and min-$p$ degrades gently.

::figure kept-tokens-zipf | Tokens kept by top-p 0.9 and min-p 0.1 on the Zipf toy (s = 1.5, 128,256 tokens) as temperature rises. Top-p keeps 56 tokens at T = 1, 37,342 at 1.5 and 85,862 at 2; min-p keeps 4, 9 and 21.

_Practice:_ [Min-p Sampling](problem:lm-min-p-sampling)

## Filter order, and a sampler you can run

Order matters when filters are combined. Temperature applied first changes which tokens top-$p$ and min-$p$ keep. Top-$k$ is unaffected, since temperature preserves ranking.

Here is a concrete case. Logits $[3.0, 2.5, 2.0, 1.0, 0.5, 0.0, -1.0, -2.0]$, top-$p$ = 0.9, and $T = 2$.

- Temperature first (probabilities at $T=2$ are $0.287, 0.224, 0.174, 0.106, 0.082, 0.064, 0.039, 0.024$): top-$p$ keeps 6 tokens.
- Top-$p$ first at $T = 1$, then temperature on the survivors: the first filter keeps 4 tokens, and temperature then only reshapes those 4 into $0.363, 0.283, 0.220, 0.134$.

Same parameters, different behaviour. Serving stacks differ in the order, so identical settings can give different text on two engines.

A complete sampler is short. This one applies temperature, then top-$k$, min-$p$ and top-$p$, and returns the final probabilities:

```python
import numpy as np

def softmax(z):
    e = np.exp(z - z.max())
    return e / e.sum()

def next_token_probs(logits, temperature=1.0, top_k=0, top_p=1.0, min_p=0.0):
    p = softmax(logits / temperature)
    keep = np.ones_like(p, dtype=bool)
    order = np.argsort(-p)
    if top_k > 0:
        keep[order[top_k:]] = False
    if min_p > 0:
        keep &= p >= min_p * p.max()
    if top_p < 1.0:
        csum = np.cumsum(p[order])
        n = np.searchsorted(csum, top_p - 1e-9) + 1   # the token that crosses p is kept
        mask = np.zeros_like(keep)
        mask[order[:n]] = True
        keep &= mask
    p = np.where(keep, p, 0.0)
    return p / p.sum()

logits = np.log([0.50, 0.25, 0.15, 0.07, 0.03])
print(next_token_probs(logits, top_p=0.8).round(3))
rng = np.random.default_rng(0)
draws = rng.choice(5, size=100_000, p=next_token_probs(logits, top_p=0.8))
print(np.bincount(draws, minlength=5) / 100_000)
```

It prints `[0.556 0.278 0.167 0.    0.   ]` and then `[0.55644 0.27868 0.16488 0.      0.     ]`. The second line is the observed share of 100,000 draws. It matches the first up to sampling noise, and the removed tokens are never drawn. The `softmax` subtracts the maximum before taking exponentials. That does not change the result, because the shift cancels in the ratio, but it stops `exp` from overflowing on large logits.

## Repetition, frequency and presence penalties

These edit logits for tokens already generated, before softmax. The frequency and presence rows follow the OpenAI definition, and vLLM's code applies them as `logits -= frequency_penalty * count` and `logits -= presence_penalty * (count > 0)`.

| Penalty    | Change to a seen token's logit      | Effect                  |
| ---------- | ----------------------------------- | ----------------------- |
| Repetition | $z/\theta$ if $z>0$, else $z\theta$ | Scales by a factor      |
| Frequency  | $z - \alpha_f \cdot \text{count}$   | Grows with every repeat |
| Presence   | $z - \alpha_p$                      | One flat charge         |

The sign branch is essential. Dividing $-4$ by 2 gives $-2$, which **raises** the token's probability.

Worked case: logit 4.0, seen 3 times, $\theta = 1.2$, $\alpha_f = 0.3$, $\alpha_p = 0.5$. First $4.0/1.2 = 3.33$, then $3.33 - 0.9 - 0.5 = 1.93$.

Two more cases show the difference between the styles.

**Frequency grows, repetition does not.** A token with logit 4.0 competes with another at 3.0. With $\alpha_f = 0.3$ the first token's logit after $n$ uses is $4.0 - 0.3n$: 3.7, 3.4, 3.1, then 2.8 at $n = 4$. It loses the lead on the fourth repeat. A multiplicative penalty applies once however often the token appears. That is the real difference: the repetition penalty marks a token as "seen", while the frequency penalty keeps pushing as the count rises.

**The effect on probabilities.** Logits $[4, 3, 2, -1]$ give probabilities $[0.662, 0.244, 0.090, 0.004]$. Apply $\theta = 1.2$ to the first token only and they become $[0.502, 0.359, 0.132, 0.007]$. A penalty that looks small, $4.0 \to 3.33$, moves 16 points of probability, because softmax is exponential in the logits.

Penalties do not know which repetition is wanted. Strong values damage code, tables and JSON, where braces, commas and variable names must recur. Keep them near neutral for structured output.

The repetition penalty comes from the CTRL paper, which divides the scores of already-generated tokens by a penalty. Implementations such as the Hugging Face one add the sign branch from the table, because dividing a negative logit would otherwise reward the token.

_Practice:_ [Repetition, Frequency & Presence Penalties](problem:lm-repetition-penalties)

## Stop sequences and streaming holdback

A stop sequence is a string such as `"\nUser:"` that ends generation and must not appear in the output. It can span several tokens, so the server matches on decoded text, not IDs.

While streaming, text already sent cannot be recalled. The server must hold any suffix of the buffer that is a proper prefix of some stop string.

::figure holdback | "</" might be the start of "</end>", so it waits.

```python
def safe_emit_length(buffer, stops):
    longest = max(map(len, stops))
    for k in range(min(len(buffer), longest - 1), 0, -1):
        if any(len(s) > k and s.startswith(buffer[-k:]) for s in stops):
            return len(buffer) - k
    return len(buffer)
```

The loop tries the longest suffix first. Trying short ones first would release characters that belong to a longer match. When generation ends for another reason, flush whatever is held. When several stops match, cut at the earliest position in the text, not the first one in the list.

Some outputs of this function, with the buffer on the left:

| Buffer          | Stop strings      | Safe characters | Held back |
| --------------- | ----------------- | --------------- | --------- |
| `a < b and </e` | `</end>`          | 10              | `</e`     |
| `ok\nUser`      | `\nUser:`         | 2               | `\nUser`  |
| `x</`           | `</end>` and `/>` | 1               | `</`      |
| `abc`           | `</end>`          | 3               | nothing   |

The cost of holdback is small: at most `longest - 1` characters are delayed, and only while they could still become a stop string. If the stop string is also something users type often, a reply that mentions it will pause for one token and then continue.

Stop strings differ from stop **token IDs**. Most models have an end-of-sequence token that the model itself emits when it is done. Engines stop on that automatically. A stop string is for text patterns you add on top, such as a role label in a chat transcript. One more detail: the OpenAI API says the returned text will not contain the stop sequence, and vLLM also leaves it out unless you set `include_stop_str_in_output`.

_Practice:_ [Stop Sequences & Streaming](problem:lm-stop-sequences-streaming)

## In real systems

OpenAI-style APIs expose `temperature`, `top_p`, `frequency_penalty`, `presence_penalty` and `stop`. vLLM and llama.cpp additionally offer `top_k`, `min_p` and a multiplicative `repetition_penalty`. Defaults and the order of filters differ, so a copied setting is a starting point, not a guarantee.

In vLLM the settings live in a `SamplingParams` object with fields named `temperature`, `top_p`, `top_k`, `min_p`, `repetition_penalty`, `frequency_penalty`, `presence_penalty`, `stop`, `stop_token_ids`, `include_stop_str_in_output`, `seed` and `max_tokens`. Its documentation says the repetition penalty looks at both prompt and generated tokens, while the frequency and presence penalties look only at generated text. That matters: a prompt full of a rare word does not penalise your answer's use of it unless you use the repetition penalty.

In Hugging Face Transformers, `generate` is greedy by default. Sampling needs `do_sample=True`, and then `temperature`, `top_k`, `top_p`, `min_p` and `repetition_penalty` take effect. Internally each control is a small class that edits the logits: `TemperatureLogitsWarper`, `TopKLogitsWarper`, `TopPLogitsWarper`, `MinPLogitsWarper` and `RepetitionPenaltyLogitsProcessor`. Reading their source is the quickest way to learn the exact order in your version.

**What a sampler costs.** The logits for a batch of 64 sequences are a $64 \times 128256$ array. In 32-bit floats that is 32.8 MB. Reading it once at 3.35 TB/s takes about 10 microseconds, against about 5 milliseconds for the model's own decode step on an 8B model (Chapter A3). Even a few passes, such as a sort for top-$p$, are small next to the model. The danger is an implementation that moves the logits to the CPU, or loops over tokens in Python, which can cost more than the model step. Sorting is the expensive part: it is about $V \log_2 V$ comparisons, 2.2 million for one row. FlashInfer's sampling kernels avoid the sort: its blog describes sorting-free top-p and top-k sampling that uses rejection sampling with threshold pivots.

**Per-request settings in a batch.** One decode batch holds requests from different users, each with its own temperature and `top_p`. The engine therefore applies the controls row by row, using per-row parameter tensors, so a greedy request and a creative one can share a step.

**Seeds.** A `seed` fixes the random draw but does not guarantee identical text across machines or batch sizes. Floating point sums can change in the last bits when batch composition changes, and two nearly equal logits can swap places. Treat seeded runs as reproducible on the same stack, not across stacks. Chapter A2 lists a study of why the same prompt can differ.

## Tuning and measuring on your own model

A short procedure that works for any model:

1. Fix 100 to 200 prompts that look like your real traffic, and a `max_tokens` limit.
2. Start from the model's recommended settings. If it has none, try temperature 0.7 with top-$p$ 0.9, a common starting point that is not a tested optimum, or min-$p$ between 0.05 and 0.1 at temperature 1, the range the min-$p$ paper suggests.
3. Change one control at a time. For each setting, generate several samples per prompt with different seeds.
4. Log, per sample: output length, why generation stopped (end token, stop string or length limit), distinct-1, distinct-2, and for the whole set, the corpus distinct-2.
5. Read twenty samples. Numbers find the problem and your eyes confirm it.

What the numbers tell you:

- **Many samples hit the length limit.** The model is probably looping and never emitting its end token. Look at distinct-$n$ for those samples first.
- **Low distinct-$n$ inside replies** means looping. Raise temperature a little, or add a light frequency penalty.
- **Corpus distinct-$n$ low but per-reply distinct-$n$ fine** means different requests produce near-copies. Sampling is too tight for your use. Raise temperature or loosen the truncation.
- **High distinct-$n$ but replies that read badly** is the other failure: too loose. Lower temperature, or use a smaller $p$ or a larger min-$p$.

A deterministic task such as extraction or code should usually run at temperature 0 or very close to it. Creative writing tolerates more. There is no single healthy distinct-$n$ number, since it depends on length and genre, so compare against a baseline from your own settings.

## Common mistakes

- **Tuning several knobs at once.** Change one, measure repetition and quality, then the next.
- **Using a high temperature with plain top-$p$ and expecting coherence.** In the toy above, top-$p$ 0.9 at $T = 1.5$ admits 37,342 tokens. Fix: lower the temperature or use min-$p$.
- **Strong repetition penalties on code or JSON**, where repetition is correct. Fix: keep penalties near neutral, or constrain the output format instead.
- **Dividing a negative logit by the penalty.** It moves the logit toward zero and rewards the token. Fix: multiply negative logits, as in the table.
- **Matching stop strings on token IDs.** A stop string can be split across tokens. Fix: match on the decoded text.
- **Not flushing the held-back text** when generation ends for another reason. The last few characters vanish. Fix: send the buffer when the stream closes.
- **Assuming the same parameters mean the same behaviour on two engines.** The order of the filters differs. Fix: read the engine's order, and re-measure after switching.
- **Comparing distinct-$n$ of texts with different lengths.** Longer text scores lower for no fault of the model. Fix: truncate to equal length first.

## Check yourself

1. What is distinct-1 for `x x x y`?
2. One token has probability 0.95. What do top-p = 0.9 and min-p = 0.05 keep?
3. Why multiply negative logits by $\theta$?
4. Stop string `"</end>"`, buffer `"a < b and </e"`. How many characters are safe to send?
5. Logits $[2, 1, 0]$ at temperature 0.5. What are the three probabilities?
6. With min-$p$ = 0.05 and temperature 1.5, how far below the leader's logit can a token be and still stay?
7. The tail holds 3% of the probability at each step. What is the chance that a 100-token reply draws at least one tail token?
8. A token has logit 5.0 and a rival has 3.2. With $\alpha_f = 0.5$, after how many uses of the first token does it fall behind?
9. With $\theta = 1.5$, what happens to logits $+3$ and $-2$ of seen tokens?
10. Stop string `"\nUser:"`, buffer `"ok\nUser"`. How many characters are safe?

<details class="answers">
<summary>Show answers</summary>

1. $2/4 = 0.5$.
2. Top-p keeps only the leader. Min-p sets a bar of 0.0475, so it keeps the leader and any token with at least that much.
3. Dividing a negative number by $\theta > 1$ moves it toward zero, which is a reward.
4. All but the last three: `</e` is held. The earlier `<` is followed by a space, so it can no longer match.
5. Divide by 0.5 to get $[4, 2, 0]$. The exponentials are 54.60, 7.39 and 1.00, which sum to 62.99. The probabilities are 0.867, 0.117 and 0.016.
6. The gap is $T \ln(1/m) = 1.5 \times 2.996 = 4.49$ logits.
7. $1 - 0.97^{100} = 1 - 0.0476 = 0.952$, so 95.2%.
8. After $n$ uses the logit is $5.0 - 0.5n$. At $n = 3$ it is 3.5, still ahead. At $n = 4$ it is 3.0, which is below 3.2. So after 4 uses.
9. $+3$ becomes $3/1.5 = 2.0$ and $-2$ becomes $-2 \times 1.5 = -3.0$. Both move down, so both tokens become less likely.
10. `\nUser` is 5 characters and is a proper prefix of the stop string, so it is held. The buffer has 7 characters, so 2 are safe.

</details>

## Going deeper

- **Holtzman et al., The Curious Case of Neural Text Degeneration (2019).** The nucleus sampling paper, with the argument for why likelihood-maximising decoding loops and why the nucleus changes size. Extends the top-p section.
- **Nguyen et al., Turning Up the Heat: Min-p Sampling (2024).** The min-p method and its comparison against top-p at high temperature. Extends the min-p section.
- **Fan et al., Hierarchical Neural Story Generation (2018).** Uses top-k random sampling to generate stories. Extends the top-p section, where top-k is the fixed-count baseline.
- **Keskar et al., CTRL (2019).** The origin of the repetition penalty. Extends the penalties section.
- **Welleck et al., Neural Text Generation with Unlikelihood Training (2019).** A training-time alternative for repetition, with repetition measures such as seq-rep-n that it uses for evaluation. Extends the measuring section.
- **Hinton et al., Distilling the Knowledge in a Neural Network (2015).** Uses a higher softmax temperature to get a softer distribution over classes. Extends the temperature section.
- **Hugging Face, Text generation strategies.** Greedy, sampling and beam search with runnable examples, including the `do_sample` switch. Extends the real systems section.
- **FlashInfer, Sorting-free GPU kernels for LLM sampling.** How top-p and top-k sampling can avoid a full sort. Extends "What a sampler costs".
- **vLLM documentation, SamplingParams.** The exact fields and their meaning in a production engine. Extends the real systems and stop sequence sections.
