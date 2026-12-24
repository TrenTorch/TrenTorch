# Sampling Basics: From Scores to the Next Token

## The contract at the boundary

This chapter turns Part A into code. A text generator is four small pieces: an `encode` function, the model (which returns scores), a rule that turns scores into one chosen token, and a loop that repeats. Here the model is a stand-in function, so you can see every step.

`encode(text, vocab, unk_token)` splits on whitespace and maps each piece to its ID, falling back to `vocab[unk_token]`. `decode(token_ids, id_to_token, special_ids)` reverses the lookup and skips control IDs.

```python
vocab = {"<unk>": 0, "the": 1, "cat": 2}
encode("the  cat purred", vocab)   # [1, 2, 0]
```

Three details decide whether the implementation is correct:

- `text.split()` with no argument collapses runs of whitespace and returns `[]` for an empty string. `split(" ")` does neither.
- Filter special IDs **before** joining. Filtering empty strings afterwards leaves double spaces.
- Look up the unknown ID once, and let a missing `<unk>` entry raise. A silent default of 0 would map unknown words onto whatever token 0 happens to be.

The round trip is lossy by design here: `decode(encode(s))` returns `s` only if `s` is already single-spaced and fully in the vocabulary.

## Temperature and stable softmax

$$p_i = \frac{\exp(z_i/\tau - m)}{\sum_j \exp(z_j/\tau - m)}, \qquad m = \max_j \frac{z_j}{\tau}$$

The order matters. Divide by $\tau$ first, then subtract the maximum of the **scaled** values. Every exponent is then $\le 0$, so nothing can overflow even with logits near $10^4$ and $\tau = 0.01$.

**Worked example.** Take four candidate tokens with scores $z = [3.0,\ 1.0,\ 0.5,\ -1.0]$.

| Temperature $\tau$ | Probabilities              | Reading                              |
| ------------------ | -------------------------- | ------------------------------------ |
| 0.5                | 0.975, 0.018, 0.007, 0.000 | Almost always the first token        |
| 1.0                | 0.809, 0.110, 0.066, 0.015 | The model's own opinion              |
| 2.0                | 0.559, 0.206, 0.160, 0.076 | Much more willing to pick the others |

Two branches are not optional. $\tau = 0$ returns a one-hot vector at the argmax, because the limit exists but the formula divides by zero. A negative $\tau$ would reverse the ranking and should raise.

Ties under greedy decoding go to the lowest index, which is what `np.argmax` does. Stating that rule is what makes greedy output reproducible.

## Top-k filtering

A large vocabulary gives thousands of poor tokens a tiny probability each. Added together that tail can hold several percent, so sampling hits it every few dozen tokens, and one bad token changes everything generated after it. Top-$k$ keeps the $k$ largest logits and sets the rest to $-\infty$:

$$\tilde z_i = \begin{cases} z_i & i \in \text{TopK}(z,k) \\ -\infty & \text{otherwise} \end{cases}, \qquad p = \text{softmax}(\tilde z)$$

Masking before softmax is the clean way: $e^{-\infty} = 0$, so removed tokens add nothing to the denominator and the survivors sum to 1 without a second pass.

With the scores above and $k = 2$, only $3.0$ and $1.0$ survive, and softmax gives $[0.881, 0.119]$. The two removed tokens held 8% of the probability, and that mass is shared out among the survivors.

With ties at the cut-off, "all logits at least as large as the $k$-th" can keep more than $k$ tokens. A stable sort that takes exactly $k$ indices avoids that:

```python
top_idx = np.argsort(-logits, kind="stable")[:k]
```

::viz sampler | Try k = 1, then raise the temperature and compare

A full sort is $O(|V|\log|V|)$. Since only the set matters, `np.argpartition` or `torch.topk` does the job in less, which is worth it at $|V| = 128{,}000$ on every step.

Top-$k$ has one weakness: $k$ is fixed. When the model is sure, $k = 50$ still lets in 49 poor choices. When the model is unsure, $k = 50$ may cut good ones. The chapter on decoding control shows the fix.

## The autoregressive decode loop

::figure generation-loop | The loop has exactly two exits: the end token and the token budget.

```python
context, generated = list(prompt_ids), []
for _ in range(max_new_tokens):
    next_id = int(np.argmax(step_fn(list(context))))
    context.append(next_id)
    generated.append(next_id)
    if next_id == eos_id:
        break
```

`step_fn` stands for the model: context in, logits out. The edge cases are where engines differ, so fix them explicitly:

| Case                  | Behaviour to choose                              |
| --------------------- | ------------------------------------------------ |
| `max_new_tokens <= 0` | Return `[]` without calling the model            |
| End token produced    | Include it in the output, then stop              |
| Caller's `prompt_ids` | Never mutated                                    |
| `step_fn` input       | A copy, so the model cannot alter the loop state |

APIs report which exit fired as `finish_reason`: `stop` for the end token, `length` for the budget. A `length` result is a truncated answer, and callers that parse JSON need to check it.

Each call here reads the whole context again. Chapter B3 replaces that with a KV cache, and Chapter C3 runs many of these loops in one batch.

## Common mistakes

- **Subtracting the max before dividing by the temperature.** The shift must be taken on the scaled scores.
- **Sampling without a seed** and then trying to reproduce a bug. Fix the random seed, or use greedy decoding, when you debug.
- **Applying top-$k$ after softmax** and forgetting to renormalise. The probabilities no longer sum to 1.
- **Treating `finish_reason: length` as success.** The answer may stop mid-sentence or mid-JSON.
- **Mutating the caller's prompt list** inside the loop.

## In real systems

Engines run this logic on the GPU for the whole batch at once, so sampling is one more kernel after the model. Libraries such as vLLM expose `temperature`, `top_k`, a seed per request, and `max_tokens`, and report `finish_reason`. Greedy decoding with temperature 0 is the usual setting for tests, because it makes the output repeatable.

## Check yourself

1. Why mask to $-\infty$ before softmax instead of zeroing probabilities after it?
2. With logits `[1000.0, 999.0]`, what goes wrong without the max subtraction, and what is the correct answer?
3. What does top-$k$ with $k = 1$ reduce to, and does temperature still matter then?
4. A response stops mid-sentence. Which loop exit fired?
5. For scores `[3.0, 1.0, 0.5, -1.0]` and $k = 2$, which two tokens are kept and why do their probabilities go up?

<details class="answers">
<summary>Show answers</summary>

1. Both give the same distribution if you renormalise, but masking does it in one step with no chance of forgetting.
2. `exp(1000)` is infinite, giving `NaN`. The answer is about `[0.731, 0.269]`.
3. Greedy decoding. Temperature cannot reorder logits, so it has no effect.
4. The token budget.
5. The tokens with scores 3.0 and 1.0. The probability that belonged to the removed tokens is shared among the survivors when softmax is applied again.

</details>
