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

Real tokenizers add one more trap when text is streamed. A byte-level tokenizer can split one character, such as an emoji, across several tokens, and no single one of those tokens is valid text. Decoding each new token alone shows a replacement character. The fix is to decode the whole tail of generated IDs and send only the text that is complete, holding back an unfinished character until the next token arrives.

## Temperature and stable softmax

The model returns one raw score, a **logit**, for every token in the vocabulary. Softmax turns scores into probabilities, and temperature $\tau$ controls how sharp they are:

$$p_i = \frac{\exp(z_i/\tau - m)}{\sum_j \exp(z_j/\tau - m)}, \qquad m = \max_j \frac{z_j}{\tau}$$

The order matters. Divide by $\tau$ first, then subtract the maximum of the **scaled** values. Every exponent is then $\le 0$, so nothing can overflow even with logits near $10^4$ and $\tau = 0.01$.

Why is subtracting $m$ allowed? Write $s_i = z_i/\tau$. Then

$$\frac{e^{s_i - m}}{\sum_j e^{s_j - m}} = \frac{e^{-m}\,e^{s_i}}{e^{-m}\sum_j e^{s_j}} = \frac{e^{s_i}}{\sum_j e^{s_j}}.$$

The factor $e^{-m}$ cancels, so softmax does not change when you add the same constant to every score. Only the **gaps** between scores matter. The shift is free, and it makes the largest exponent exactly 0.

This is not a theoretical worry. In FP16 the largest number is 65,504, and $e^{11} = 59{,}874$ still fits but $e^{12}$ is infinite. Logits above 12 are not rare, and $\tau = 0.1$ turns a logit of 1.2 into 12. In FP64 the same failure appears at about 710. Engines compute softmax in FP32 for this reason.

**Worked example.** Take four candidate tokens with scores $z = [3.0,\ 1.0,\ 0.5,\ -1.0]$.

| Temperature $\tau$ | Probabilities              | Reading                              |
| ------------------ | -------------------------- | ------------------------------------ |
| 0.5                | 0.975, 0.018, 0.007, 0.000 | Almost always the first token        |
| 1.0                | 0.809, 0.110, 0.066, 0.015 | The model's own opinion              |
| 2.0                | 0.559, 0.206, 0.160, 0.076 | Much more willing to pick the others |

Temperature acts on the gaps. The odds of the first token against the second are $e^{(z_1 - z_2)/\tau}$. The gap is 2.0, so the odds are $e^{4} = 55$ at $\tau = 0.5$, $e^2 = 7.4$ at $\tau = 1$ and $e^1 = 2.7$ at $\tau = 2$. At $\tau = 0.1$ they are about $5 \times 10^8$, which is why tiny temperatures act like greedy decoding. At the other end, a huge $\tau$ flattens everything towards $1/4$ each: at $\tau = 100$ the probabilities are 0.255, 0.250, 0.249, 0.245. In bits of entropy (a measure of how undecided the distribution is), the three rows above are 0.19, 0.95 and 1.64, out of a maximum of 2.

Two branches are not optional. $\tau = 0$ returns a one-hot vector at the argmax, because the limit exists but the formula divides by zero. A negative $\tau$ would reverse the ranking and should raise.

Ties under greedy decoding go to the lowest index, which is what `np.argmax` does. Stating that rule is what makes greedy output reproducible.

Engines also report **log-probabilities**. These come from the same shifted numbers: $\log p_i = s_i - m - \log\sum_j e^{s_j - m}$. For the table above, the first token at $\tau = 1$ has $\log p = -0.212$, which is $\ln 0.809$. Computing the logarithm of the sum in this form avoids taking the log of a probability that has already underflowed to 0.

## Top-k filtering

A large vocabulary gives thousands of poor tokens a tiny probability each. Added together that tail can hold several percent, so sampling hits it every few dozen tokens, and one bad token changes everything generated after it. Top-$k$ keeps the $k$ largest logits and sets the rest to $-\infty$:

$$\tilde z_i = \begin{cases} z_i & i \in \text{TopK}(z,k) \\ -\infty & \text{otherwise} \end{cases}, \qquad p = \text{softmax}(\tilde z)$$

Masking before softmax is the clean way: $e^{-\infty} = 0$, so removed tokens add nothing to the denominator and the survivors sum to 1 without a second pass.

With the scores above and $k = 2$, only $3.0$ and $1.0$ survive, and softmax gives $[0.881, 0.119]$. The two removed tokens held 8% of the probability, and that mass is shared out among the survivors.

With ties at the cut-off, "all logits at least as large as the $k$-th" can keep more than $k$ tokens. A stable sort that takes exactly $k$ indices avoids that:

```python
top_idx = np.argsort(-logits, kind="stable")[:k]
```

::figure topk-temperature | Top-k on the four scores [3.0, 1.0, 0.5, -1.0]. With k = 2 the two survivors share the whole probability, 0.881 and 0.119. At temperature 2 the same two survivors get 0.731 and 0.269, so the temperature decides how even the survivors are and top-k decides who survives.

A full sort is $O(|V|\log|V|)$. Since only the set matters, `np.argpartition` or `torch.topk` does the job in less, which is worth it at $|V| = 128{,}000$ on every step.

Top-$k$ has one weakness: $k$ is fixed. When the model is sure, $k = 50$ still lets in 49 poor choices. When the model is unsure, $k = 50$ may cut good ones. Chapter B4 shows the fix.

### How big is the tail, really?

Here is a synthetic example, built to show the effect and not measured from a model. Take a vocabulary of 128,256 tokens (the size of Llama 3's). Five plausible tokens get logits 9.0, 8.0, 7.5, 7.0 and 6.5. The other 128,251 get random logits drawn from a normal distribution with mean $-5.5$ and standard deviation 1. The five leaders then hold about 94.4% of the probability, with the top one at 52%. Every tail token is tiny: the largest is about 0.002%. Yet together they hold **5.6%**. Over a 200-token reply you expect about 11 tail tokens, and the chance of at least one is above 99.99%.

Two lessons follow. First, "each bad token is very unlikely" does not mean "bad tokens are rare": the count of tokens is what matters. Second, a fixed $k$ barely helps when the tail is this flat. Keeping the top 50 removes only the part beyond 50, which is still 5.5%. Raising the temperature makes it worse: at $\tau = 2$ the five leaders fall to 2.6% of the probability. (Real tails are not this flat, so real numbers differ, but the shape of the problem is the same.)

::figure tail-mass | One synthetic 128,256-token distribution. At temperature 1 the five leaders hold 94.4% and the 128,251 tail tokens hold 5.6%. At temperature 2 the leaders fall to 2.6% and the tail grows to 97.4%.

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

APIs report which exit fired as `finish_reason`: `stop` for the end token or a stop string, `length` for the budget. A `length` result is a truncated answer, and callers that parse JSON need to check it.

Each call here reads the whole context again. Chapter B3 replaces that with a KV cache, and Chapter C3 runs many of these loops in one batch.

## A sampler you can run

This is the whole sampling step in one piece: temperature, stable softmax and top-$k$, with the branches from above. It uses NumPy only.

```python
import numpy as np

def softmax(z, tau=1.0):
    if tau < 0:
        raise ValueError(f"temperature must be >= 0, got {tau}")
    z = np.asarray(z, dtype=np.float64)
    if tau == 0:                                   # limit of the formula: one-hot at the argmax
        p = np.zeros_like(z)
        p[np.argmax(z)] = 1.0
        return p
    s = z / tau                                    # divide first, then shift
    e = np.exp(s - s.max())
    return e / e.sum()

def top_k_mask(z, k):
    z = np.asarray(z, dtype=np.float64)
    if k is None or k >= z.size:
        return z
    if k < 1:
        raise ValueError(f"k must be >= 1, got {k}")
    keep = np.argsort(-z, kind="stable")[:k]       # exactly k indices, ties to the lowest index
    out = np.full_like(z, -np.inf)
    out[keep] = z[keep]
    return out

def sample(z, tau, k, rng):
    p = softmax(top_k_mask(z, k), tau)
    return int(rng.choice(p.size, p=p))

z = [3.0, 1.0, 0.5, -1.0]
for tau in (0.5, 1.0, 2.0):
    print("tau", tau, np.round(softmax(z, tau), 3))
print("k=2    ", np.round(softmax(top_k_mask(z, 2)), 3))
print("k=2 t=2", np.round(softmax(top_k_mask(z, 2), 2.0), 3))
print("[1000, 999]", np.round(softmax([1000.0, 999.0]), 3))
```

```
tau 0.5 [0.975 0.018 0.007 0.   ]
tau 1.0 [0.809 0.11  0.066 0.015]
tau 2.0 [0.559 0.206 0.16  0.076]
k=2     [0.881 0.119 0.    0.   ]
k=2 t=2 [0.731 0.269 0.    0.   ]
[1000, 999] [0.731 0.269]
```

Every probability in this chapter's tables comes from this code. The last line is the case that breaks the naive version: `exp(1000)` is infinite and the naive result is `NaN`. The code uses 64-bit floats for clarity. An engine would keep the logits in FP32.

## What the loop costs

The loop above recomputes the whole context at each step. That works for a toy and wastes almost everything for a real model. Let the prompt have $P$ tokens and the reply $N$. Without a cache, step $i$ processes $P + i$ tokens, so the total is

$$\sum_{i=0}^{N-1}(P+i) = NP + \frac{N(N-1)}{2}.$$

With a KV cache, the prompt is processed once and each later step handles one token: $P + N - 1$ in total. For $P = 1000$ and $N = 200$ that is 219,900 tokens against 1,199, which is **183 times** the arithmetic. The gap grows with $N$: at $P = N = 1000$ it is 750 times.

How much time that costs depends on the hardware, using the numbers from Chapter A3. On an H100 with the 8B model, each uncached step is a small prefill of about 1,000 tokens, which needs about 16 to 19 ms of arithmetic. A cached step needs only the 4.8 ms weight read. Over 200 steps that is about 3.6 seconds against 1.0 second, a factor of 3.7, much less than 183. The reason is that cached decode is memory-bound and leaves most of the arithmetic unused, so the uncached loop mostly uses arithmetic that was idle anyway. (This counts weights only and ignores attention.) With a large batch, decode becomes compute-bound and the gap approaches the full factor.

Two other costs belong to this step of the pipeline.

- **The output head.** The model ends with one matrix that maps the hidden vector to one score per vocabulary token. For Llama 3 8B it is $4096 \times 128256$ numbers, 1.05 GB in FP16. At 3.35 TB/s it takes 0.31 ms to read, which is about 6.5% of a 4.8 ms decode step. Producing the scores is not free.
- **The scores themselves.** One row of logits in FP32 is 128,256 × 4 = 513 KB. A batch of 256 sequences needs 131 MB for one step, and sampling must scan all of it: a top-$k$ over 128,000 numbers for every sequence at every step. The vocabulary has grown over model generations (32,000 tokens in Llama 2, 128,256 in Llama 3), so this part grew four times.

## Reproducibility and failure modes

**Seeds.** A sampled run is only repeatable if the random generator is seeded and used in the same order. In a batch, each request needs its own generator. Sharing one makes a request's output depend on who else was in the batch.

**Greedy is not always identical.** With temperature 0 and a fixed tie rule you would expect the same text every time. It is not guaranteed. Floating-point addition is not associative: in Python, `(0.1 + 0.2) + 0.3` is `0.6000000000000001` and `0.1 + (0.2 + 0.3)` is `0.6`. A GPU kernel may add numbers in a different order depending on batch size, so two logits that are almost tied can swap places between runs, and from that token on the text differs. When you compare outputs across runs or machines, expect small differences.

**NaN.** One `NaN` in the logits spreads through softmax to every probability, and `argmax` of an array with a `NaN` is not meaningful. It usually comes from an overflow upstream or from the naive softmax. Check for it, and raise with the step number, instead of sampling from it.

**Everything masked.** If a filter removes every token, the denominator is 0 and the result is `NaN`. Top-$k$ with $k \ge 1$ always leaves one token, but a grammar or a stop list can remove all of them. Treat an empty set as an error.

**Wrong budget.** `max_new_tokens` smaller than the answer needs gives `finish_reason: length` and a cut-off answer. For JSON output this is invalid text with no error from the sampler.

## Testing your sampler

Three checks catch most mistakes, and none needs a model. They use the functions above.

```python
z = np.array([3.0, 1.0, 0.5, -1.0])

print("shift invariant:", np.allclose(softmax(z), softmax(z + 500.0)))
print("low tau = greedy:", np.allclose(softmax(z, 1e-3), softmax(z, 0.0)))

def worst_z(z, tau, k, n=20_000):
    rng = np.random.default_rng(42)
    p = softmax(top_k_mask(z, k), tau)
    counts = np.bincount([sample(z, tau, k, rng) for _ in range(n)], minlength=len(z))
    se = np.sqrt(p * (1 - p) / n)                  # standard error of each frequency
    live = se > 0
    assert counts[~live & (p == 0)].sum() == 0, "a masked token was drawn"
    return np.abs((counts / n - p)[live] / se[live]).max()

print("worst z, no top-k :", round(worst_z(z, 1.0, None), 2))
print("worst z, k=2      :", round(worst_z(z, 1.0, 2), 2))
```

```
shift invariant: True
low tau = greedy: True
worst z, no top-k : 1.03
worst z, k=2      : 0.37
```

The first two lines test the maths. The last two draw 20,000 samples and compare how often each token appeared with its probability. The standard error of a frequency is $\sqrt{p(1-p)/n}$, which is 0.003 for $p = 0.809$ and $n = 20{,}000$. A frequency within about 3 standard errors of its probability is normal, so a worst value below 3 or 4 passes. The exact values depend on the seed and the NumPy version, so yours may differ. A value of 10 or more means the sampler is drawing from the wrong distribution, for example because it forgot to renormalise after masking.

## In real systems, and how it changed

Engines run this logic on the GPU for the whole batch at once, so sampling is one more kernel after the model. The names differ by library:

- **vLLM** takes a `SamplingParams` object with `temperature`, `top_k`, `seed`, `max_tokens` and `stop_token_ids`, and each output carries a `finish_reason`. Its documentation says temperature 0 means greedy sampling.
- **Hugging Face Transformers** uses `generate()` with `do_sample`, `temperature`, `top_k`, `max_new_tokens` and `eos_token_id`. Greedy is `do_sample=False`. With `do_sample=True`, a temperature of exactly 0 is rejected, because the formula would divide by zero.
- **llama.cpp** exposes `--temp`, `--top-k` and `-s, --seed` on its command line.

Greedy decoding is the usual setting for tests, because it makes the output repeatable (within the limits above).

The same scores and the same rule have stayed. What changed is the pressure on them. Early neural translation systems often used beam search, which keeps several candidate sentences and picks the best by total probability. For open-ended text this tends to give dull and repetitive output, and top-$k$ sampling (2018) and then nucleus sampling (2019) became the standard. Meanwhile vocabularies grew from 50,257 tokens in GPT-2 to 128,256 in Llama 3, so the tail grew and so did the cost of scanning it.

## Common mistakes

- **Subtracting the max before dividing by the temperature.** The shift must be taken on the scaled scores. Fix: scale first, then shift.
- **Sampling without a seed** and then trying to reproduce a bug. Fix: seed the generator per request, or use greedy decoding, when you debug.
- **Applying top-$k$ after softmax** and forgetting to renormalise. The probabilities no longer sum to 1. Fix: mask the logits with $-\infty$ before softmax.
- **Treating `finish_reason: length` as success.** The answer may stop mid-sentence or mid-JSON. Fix: check it, and retry with a larger budget or report an error.
- **Mutating the caller's prompt list** inside the loop. Fix: copy it first.
- **Decoding streamed tokens one at a time.** A character split over several tokens shows as a replacement character. Fix: decode the tail and hold back incomplete text.
- **Using FP16 softmax.** $e^{12}$ overflows. Fix: compute softmax and log-probabilities in FP32.
- **Believing greedy output is bit-identical everywhere.** Float addition order changes with batch size. Fix: compare outputs with a tolerance, or pin the batch settings when you need exact repeats.

## Check yourself

1. Why mask to $-\infty$ before softmax instead of zeroing probabilities after it?
2. With logits `[1000.0, 999.0]`, what goes wrong without the max subtraction, and what is the correct answer?
3. What does top-$k$ with $k = 1$ reduce to, and does temperature still matter then?
4. A response stops mid-sentence. Which loop exit fired?
5. For scores `[3.0, 1.0, 0.5, -1.0]` and $k = 2$, which two tokens are kept and why do their probabilities go up?
6. For scores `[3.0, 1.0, 0.5, -1.0]` at $\tau = 1$, what is the log-probability of the first token? Use $\log\sum_j e^{z_j} = 3.2117$.
7. The odds of the first token against the second, for the same scores, at $\tau = 0.25$ and at $\tau = 4$?
8. A 1,000-token prompt and a 500-token reply, with no KV cache. How many tokens are processed in total, and how many with a cache?
9. In FP32, one row of logits for a 128,256-token vocabulary: how many bytes? For a batch of 64?
10. You draw 40,000 samples and a token with $p = 0.1$ appears 4,150 times. Is that unusual?

<details class="answers">
<summary>Show answers</summary>

1. Both give the same distribution if you renormalise, but masking does it in one step with no chance of forgetting.
2. `exp(1000)` is infinite, giving `NaN`. The answer is about `[0.731, 0.269]`.
3. Greedy decoding. Temperature cannot reorder logits, so it has no effect.
4. The token budget.
5. The tokens with scores 3.0 and 1.0. The probability that belonged to the removed tokens is shared among the survivors when softmax is applied again.
6. $\log p_1 = 3.0 - 3.2117 = -0.2117$, so $p_1 = e^{-0.2117} = 0.809$.
7. The gap is 2.0, so the odds are $e^{2/\tau}$. At $\tau = 0.25$ that is $e^{8} \approx 2{,}981$. At $\tau = 4$ it is $e^{0.5} \approx 1.65$.
8. Without a cache: $500 \times 1000 + 500 \times 499 / 2 = 500{,}000 + 124{,}750 = 624{,}750$. With a cache: $1000 + 499 = 1{,}499$. The ratio is about 417.
9. $128{,}256 \times 4 = 513{,}024$ bytes, about 501 KiB. For 64 sequences that is $32{,}833{,}536$ bytes, about 32.8 MB.
10. The expected count is 4,000 and the standard error is $\sqrt{40000 \times 0.1 \times 0.9} = 60$ draws. 4,150 is 150 above, which is 2.5 standard errors. That is a little high but not alarming. Beyond about 4 would be.

</details>

## Going deeper

- **The Curious Case of Neural Text Degeneration (Holtzman et al., 2019).** Shows why greedy and beam search degenerate and introduces nucleus sampling. Extends the top-$k$ tail section and the history paragraph.
- **Hierarchical Neural Story Generation (Fan, Lewis and Dauphin, 2018).** Uses top-$k$ random sampling to generate stories; see its generation section. Extends the top-$k$ section.
- **Neural Machine Translation of Rare Words with Subword Units (Sennrich, Haddow and Birch, 2016).** The byte-pair merging idea behind most tokenizers. Chapter A1 builds it by hand. Extends "The contract at the boundary".
- **Hugging Face, Text generation strategies.** Documents `generate()` and the sampling options, with examples. Extends the real-systems section.
- **vLLM documentation, SamplingParams.** The exact parameter names and defaults for temperature, top-$k$, seed and stop conditions. Extends the real-systems section.
- **Karpathy, nanoGPT.** A short open implementation of a GPT. Its `generate` method divides the last-position logits by the temperature, applies top-$k$ with `torch.topk`, and samples. Extends the decode loop and the sampler.
- **PyTorch documentation, torch.topk.** The operation behind top-$k$ on a GPU. Extends the top-$k$ section.
- **NumPy documentation, numpy.argpartition.** The cheaper selection used in place of a full sort. Extends the top-$k$ section.
