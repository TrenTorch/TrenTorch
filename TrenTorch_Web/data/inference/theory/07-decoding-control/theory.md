# Decoding Control

## Measuring repetition and diversity

The model gives a distribution. Decoding decides what to do with it, and the two failure modes pull in opposite directions: greedy decoding loops, loose sampling drifts. Measure before tuning.

$$\text{distinct-}n = \frac{\text{unique } n\text{-grams}}{\text{total } n\text{-grams}}$$

For tokens `a b a b a b` there are 5 bigrams and only 2 unique ones (`ab`, `ba`), so distinct-2 is 0.4. Healthy prose scores near 1 for larger $n$.

For a set of samples there are two numbers and they answer different questions. Averaging each sample's score measures looping inside replies. Pooling all n-grams before dividing (corpus distinct-$n$) also drops when different replies are copies of each other.

_Practice:_ [Repetition & Diversity Metrics](problem:lm-repetition-diversity-metrics)

## Top-p (nucleus) sampling

A fixed $k$ is wrong in both directions: when the model is certain, $k = 50$ admits 49 bad tokens, and when a hundred words are all reasonable, $k = 5$ discards most of them. **Top-$p$** adapts: sort by probability, keep the smallest prefix whose total reaches $p$, renormalise.

For probabilities $[0.50, 0.25, 0.15, 0.07, 0.03]$ and $p = 0.8$: the running totals are $0.50, 0.75, 0.90$, so three tokens survive and become $[0.556, 0.278, 0.167]$.

The token that crosses the threshold is **included**, so the set is never empty. Compare with a small tolerance, because a running sum of $0.1 + 0.2$ is not exactly $0.3$.

::figure truncation | Top-k counts tokens, top-p counts probability mass, min-p compares against the leader.

_Practice:_ [Top-p Sampling](problem:lm-top-p-nucleus-sampling)

## Min-p sampling

**Min-$p$** keeps every token with $p_i \ge \text{min\_p} \times p_{\max}$. The bar moves with the model's confidence. With `min_p = 0.1`, a leader at 0.9 sets a bar of 0.09, while a leader at 0.05 sets a bar of 0.005.

Top-$p$ has a weakness on flat distributions: to collect 90% of the mass it must admit a long tail, and the tail grows as temperature rises. Min-$p$ keeps rejecting tokens that are far less likely than the best one, which is why it is popular for high-temperature creative generation.

::viz sampler | Raise the temperature, then compare top-p and min-p

Order matters when filters are combined. Temperature applied first changes which tokens top-$p$ and min-$p$ keep. Top-$k$ is unaffected, since temperature preserves ranking. Serving stacks differ in the order, so identical parameters can give different behaviour on two engines.

_Practice:_ [Min-p Sampling](problem:lm-min-p-sampling)

## Repetition, frequency and presence penalties

These edit logits for tokens already generated, before softmax.

| Penalty    | Change to a seen token's logit      | Effect                  |
| ---------- | ----------------------------------- | ----------------------- |
| Repetition | $z/\theta$ if $z>0$, else $z\theta$ | Scales by a factor      |
| Frequency  | $z - \alpha_f \cdot \text{count}$   | Grows with every repeat |
| Presence   | $z - \alpha_p$                      | One flat charge         |

The sign branch is essential. Dividing $-4$ by 2 gives $-2$, which **raises** the token's probability.

Worked case: logit 4.0, seen 3 times, $\theta = 1.2$, $\alpha_f = 0.3$, $\alpha_p = 0.5$. First $4.0/1.2 = 3.33$, then $3.33 - 0.9 - 0.5 = 1.93$.

Penalties do not know which repetition is wanted. Strong values damage code, tables and JSON, where braces, commas and variable names must recur. Keep them near neutral for structured output.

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

_Practice:_ [Stop Sequences & Streaming](problem:lm-stop-sequences-streaming)

## Common mistakes

- **Tuning several knobs at once.** Change one, measure repetition and quality, then the next.
- **Using a high temperature with plain top-$p$ and expecting coherence.** The tail grows, so min-$p$ or a lower temperature is safer.
- **Strong repetition penalties on code or JSON**, where repetition is correct.
- **Matching stop strings on token IDs.** A stop string can be split across tokens, so match on the decoded text.
- **Not flushing the held-back text** when generation ends for another reason.

## In real systems

OpenAI-style APIs expose `temperature`, `top_p`, `frequency_penalty`, `presence_penalty` and `stop`. vLLM and llama.cpp additionally offer `top_k`, `min_p` and a multiplicative `repetition_penalty`. Defaults and the order of filters differ, so a copied setting is a starting point, not a guarantee.

## Check yourself

1. What is distinct-1 for `x x x y`?
2. One token has probability 0.95. What do top-p = 0.9 and min-p = 0.05 keep?
3. Why multiply negative logits by $\theta$?
4. Stop string `"</end>"`, buffer `"a < b and </e"`. How many characters are safe to send?

<details class="answers">
<summary>Show answers</summary>

1. $2/4 = 0.5$.
2. Top-p keeps only the leader. Min-p sets a bar of 0.0475, so it keeps the leader and any token with at least that much.
3. Dividing a negative number by $\theta > 1$ moves it toward zero, which is a reward.
4. All but the last three: `</e` is held. The earlier `<` is followed by a space, so it can no longer match.

</details>
