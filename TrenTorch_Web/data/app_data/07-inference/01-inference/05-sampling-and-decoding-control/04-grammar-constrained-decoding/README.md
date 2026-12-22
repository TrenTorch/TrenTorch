---
name: lm-grammar-constrained-decoding
title: Grammar-Constrained Decoding
tags: [decoding, structured-output, constraints]
difficulty: Advanced
---

## Statement

### The problem, from first principles

Applications often need the model's output to be valid JSON, a number or a fixed set of labels. Asking nicely in the prompt fails some fraction of the time, and parsing failures break the pipeline. **Constrained decoding** guarantees validity by editing the logits at every step: tokens that would take the text outside the allowed language are set to `-inf` so they can never be sampled. The allowed language is described by a small state machine. At each step you ask, for every vocabulary token, whether feeding its characters to the machine from the current state stays valid, and mask the rest.

### From theory to code

Implement `advance`, `allowed_token_ids` and `mask_logits`.

### Constraints

- The state machine is a dict `transitions` mapping `(state, char)` to the next state. A character with no entry is invalid.
- `advance(transitions, state, token)` feeds the characters of `token` one at a time and returns the final state, or `None` if any character is invalid. An empty token returns `state` unchanged.
- `allowed_token_ids(transitions, state, vocab)` returns the sorted list of ids `i` such that `advance(transitions, state, vocab[i])` is not `None` and `vocab[i]` is non-empty.
- `mask_logits(logits, allowed)` returns a copy of `logits` with `-inf` at every id not in `allowed`.

### Hints

<details>
<summary>Hint 1</summary>

Multi-character tokens are common in real vocabularies, so check every character of the token, not just the first.

</details>

<details>
<summary>Hint 2</summary>

Test with the language of non-negative integers: states `'start'`, `'digits'`, with digits allowed in both and `'0'` allowed first only as the whole number.

</details>

## Theory

### The simple version

A railway lets a train leave only if every junction on its route is open. A token is like a train. It has to travel one junction for each character it contains. If any junction on its route is closed, the token is not allowed to leave.

### The formula

Let $s$ be the current state of a small state machine. The state machine is a set of rules that says which characters may come next. Let $v_i$ be the characters of token $i$. Let $\delta^\ast(s, v_i)$ be the state reached after reading all of $v_i$, starting from $s$. The symbol $\bot$ means the machine rejected the text somewhere along the way.

$$
\tilde z_i = \begin{cases} z_i & \delta^\ast(s, v_i) \ne \bot\\ -\infty & \text{otherwise}\end{cases}
$$

Here $z_i$ is the raw score of token $i$. Softmax turns a score of $-\infty$ into a probability of 0, because $e^{-\infty} = 0$. So an invalid token can never be sampled, and every finished output is accepted by the machine.

### Worked example

The machine accepts non-negative integers. It has two states, `start` and `digits`. From either state, each digit moves the machine to `digits`. The vocabulary is `["1", "12", "a", "1a", "", "007", "-"]`. Starting from `start`:

- `"1"` is one digit. Allowed.
- `"12"` is two digits. Allowed.
- `"a"` is not a digit. Rejected.
- `"1a"` has a digit, then `"a"`. The second character is rejected, so the whole token is rejected.
- `""` is empty. It is excluded, because an empty token makes no progress.
- `"007"` is three digits. Allowed.
- `"-"` is not a digit. Rejected.

The allowed ids are `[0, 1, 5]`. Now take raw scores $z = (5.0,\ 9.0,\ 0.0,\ 9.5,\ 1.0,\ 2.0,\ 7.0)$. After masking, the scores become $(5.0,\ 9.0,\ -\infty,\ -\infty,\ -\infty,\ 2.0,\ -\infty)$. Token 3 (`"1a"`) had the highest raw score, $9.5$, but it now has no chance at all.

Softmax subtracts the largest score, 9.0, before exponentiating. The terms are $e^{5-9} = e^{-4} \approx 0.01832$, $e^{0} = 1$, and $e^{2-9} = e^{-7} \approx 0.00091$. Their sum is about $1.01923$. The chances are:

$$
\pi_0 \approx \frac{0.01832}{1.01923} = 0.0180, \quad
\pi_1 \approx \frac{1}{1.01923} = 0.9811, \quad
\pi_5 \approx \frac{0.00091}{1.01923} = 0.0009
$$

These add up to 1.0000.

### Common mistakes

- **Checking only the first character of a token.** `"1a"` starts with a valid digit but is still invalid.
- **Forgetting that the state changes.** After each token is picked, the state moves on, so the allowed set must be recomputed at every step.
- **Allowing the empty token.** It makes no progress and can loop forever.
- **Writing a grammar with no way to finish.** If no token can end a complete output, decoding gets stuck. Make sure an end token is allowed once the output is complete.
- **Forcing the model into unnatural text.** A very strict grammar can push the model into strange output. Keep the grammar close to what the model would naturally write.

### How this is done in practice

Libraries such as Outlines, llama.cpp grammars and XGrammar do this kind of masking. Checking every token against the machine at every step is slow for big vocabularies, so these libraries work to make the check cheaper, for example by precomputing the allowed set for each state.

### Where this shows up in real systems

Typical uses are JSON output that a program must parse, function calls with fixed argument shapes, and answers that must be one of a fixed list of labels. The main risk is a grammar that fights the model, which shows up as odd or forced text.

### Sources

- [Efficient Guided Generation for Large Language Models (grammar/regex constrained decoding)](https://arxiv.org/abs/2307.09702)
- [Hugging Face, Text generation strategies](https://huggingface.co/docs/transformers/main/en/generation_strategies)

## Explanation

`advance` lifts a per-character machine to tokens. The mask keeps only tokens whose entire character sequence is valid and tests with a tiny integer grammar show multi-character tokens like `12` being allowed while `1a` is not.
