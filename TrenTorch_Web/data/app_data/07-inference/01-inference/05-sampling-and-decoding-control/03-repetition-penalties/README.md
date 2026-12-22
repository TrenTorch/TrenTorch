---
name: lm-repetition-penalties
title: Repetition, Frequency & Presence Penalties
tags: [decoding, sampling, penalties]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Language models love to loop: once a phrase appears, its tokens become more likely to appear again, and greedy or low-temperature decoding can repeat the same sentence forever. Decoding libraries fight this by editing the logits of tokens that have already been generated. Three common rules exist. The **repetition penalty** (from the CTRL paper) divides the logit of a seen token by a factor when it is positive and multiplies it when it is negative, so the token always becomes less likely. The **frequency penalty** subtracts an amount proportional to how many times the token has appeared, and the **presence penalty** subtracts a flat amount once if it has appeared at all.

### From theory to code

Implement `apply_penalties`.

### Constraints

- `logits` is a 1-D float array over the vocabulary and `generated_ids` is a list of the token ids produced so far.
- First apply the repetition penalty `rep > 0` to every distinct generated token: a positive logit becomes `logit / rep`, a negative logit becomes `logit * rep` (`rep = 1.0` changes nothing).
- Then, for every token with count `c > 0`, subtract `freq * c + pres`.
- Tokens never generated are untouched. Return a new array and do not modify `logits`.

### Hints

<details>
<summary>Hint 1</summary>

`np.bincount(generated_ids, minlength=len(logits))` gives all counts at once.

</details>

<details>
<summary>Hint 2</summary>

Apply the repetition rule before the subtractive penalties, and only where the count is positive.

</details>

## Theory

### The simple version

Think of a friend who keeps repeating the same favourite word. Each time they use it, you give them a small push away from it. There are three kinds of push. One is a flat push for having used the word at all, which is the presence penalty. One is a push that grows with each repeat, which is the frequency penalty. The third is a rule that makes the word less likely, whatever its score, which is the repetition penalty.

### The formula

A logit $z_i$ is the raw score the model gives token $i$ before it is turned into a probability. Let $c_i$ be how many times token $i$ was generated so far. Let $\theta > 1$ be the repetition setting. Let $\alpha_f$ be the frequency setting and $\alpha_p$ the presence setting. The symbol $\mathbf{1}[c_i > 0]$ equals 1 when the token was generated at least once and 0 otherwise.

$$
z_i' = \begin{cases}
z_i / \theta & z_i > 0,\; c_i > 0\\
z_i \cdot \theta & z_i \le 0,\; c_i > 0\\
z_i & c_i = 0
\end{cases}
\qquad z_i'' = z_i' - \alpha_f\,c_i - \alpha_p\,\mathbf{1}[c_i > 0]
$$

For a positive logit, dividing by $\theta$ shrinks it. For a negative logit, multiplying by $\theta$ makes it more negative. Both lower the chance of the token.

### Worked example

Four tokens have logits $z = (2.0,\ -1.0,\ 0.5,\ 3.0)$. The generated tokens so far are $0, 0, 1$, so the counts are $c = (2, 1, 0, 0)$. The settings are $\theta = 2.0$, $\alpha_f = 0.5$ and $\alpha_p = 0.25$.

- **Token 0** has a positive logit and count 2. Repetition step: $2.0 / 2.0 = 1.0$. Subtractive step: $0.5 \times 2 + 0.25 = 1.25$. Result: $1.0 - 1.25 = -0.25$.
- **Token 1** has a negative logit and count 1. Repetition step: $-1.0 \times 2.0 = -2.0$. Subtractive step: $0.5 \times 1 + 0.25 = 0.75$. Result: $-2.0 - 0.75 = -2.75$.
- **Tokens 2 and 3** were never generated, so they stay at $0.5$ and $3.0$.

The new logits are $(-0.25,\ -2.75,\ 0.5,\ 3.0)$.

### Common mistakes

- **Dividing a negative logit.** Dividing $-1.0$ by 2 gives $-0.5$, which is higher and makes the token more likely. The sign check prevents this.
- **Thinking the presence penalty grows with count.** It is a flat amount, applied once, however often the token appears.
- **Applying the steps in the wrong order.** The repetition scaling comes first, then the subtractions.
- **Penalizing text that must repeat.** Names, code and numbers often repeat on purpose. Large penalties break them.

### How this is done in practice

Hugging Face's `RepetitionPenaltyLogitsProcessor` implements the repetition rule. Several chat APIs expose frequency and presence penalties under the names `frequency_penalty` and `presence_penalty`. The repetition penalty comes from the CTRL paper. Keep the values small, because large penalties damage text that must repeat.

### Where this shows up in real systems

Greedy decoding and low-temperature sampling are the settings most likely to fall into a loop. Penalties are a common fix in chat and code tools. Each tool chooses which tokens count as "generated" and whether the prompt counts too. This function only looks at `generated_ids`.

### Sources

- [CTRL (repetition penalty)](https://arxiv.org/abs/1909.05858)
- [Hugging Face, Text generation strategies](https://huggingface.co/docs/transformers/main/en/generation_strategies)

## Explanation

The repetition rule treats the sign carefully so that a penalty always reduces probability. The count array turns the per-token frequency logic into a vectorized subtraction.
