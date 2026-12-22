---
name: lm-stop-sequences-streaming
title: Stop Sequences & Streaming
tags: [decoding, streaming, stop-sequences]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

APIs let callers pass **stop sequences**: generation ends when the output contains one, and the stop text itself is not returned. Doing this on the full text is easy, but a streaming server must decide, token by token, which characters it can already send to the client. If the buffer ends with `"\n\nUs"` and the stop sequence is `"\n\nUser:"`, those last characters might turn out to be the start of the stop sequence, so they must be held back until the next token resolves the ambiguity. This question builds both pieces: truncating at the earliest stop, and computing how much of the buffer is safe to emit.

### From theory to code

Implement `truncate_at_stop` and `safe_emit_length`.

### Constraints

- `truncate_at_stop(text, stops)` returns `(clean_text, hit)`. If any stop string occurs in `text`, cut at the **earliest** occurrence (the smallest index among all stops) and return `(text[:index], True)`. Otherwise return `(text, False)`. Empty stop strings are ignored.
- `safe_emit_length(buffer, stops)` returns how many leading characters of `buffer` can be sent now, assuming no stop sequence has fully appeared. It is `len(buffer)` minus the length of the **longest suffix of `buffer` that is a proper prefix of some stop string**. If no suffix of the buffer is a proper prefix of a stop string, nothing is held back and the full length is returned.
- A proper prefix is shorter than the whole stop string.

### Hints

<details>
<summary>Hint 1</summary>

For the safe length, try suffix lengths from the longest possible (`min(len(buffer), longest_stop - 1)`) down to 1 and stop at the first that matches a stop's prefix.

</details>

<details>
<summary>Hint 2</summary>

`text.find(stop)` returns `-1` when absent.

</details>

## Theory

### The simple version

A mail clerk stamps letters that contain the phrase "END OF MESSAGE". Suppose a letter so far ends with "END OF MES". The clerk cannot send it yet, because the next word may complete the phrase. The clerk holds those letters back until the next word shows whether the phrase is complete. If the next word breaks the match, the held letters go out as normal.

### The formula

A stop string is a text such as `"\n\nUser:"`. Let $\ell_{\max}$ be the length of the longest stop string. The buffer $b$ holds text the server has not sent yet. The notation $b[-k:]$ means the last $k$ characters of the buffer, and $s[:k]$ means the first $k$ characters of a stop string $s$.

$$
\text{hold} = \max\{\, k : 1 \le k < |s| \text{ and } b[-k:] = s[:k] \text{ for some stop } s \,\}, \qquad
\text{safe} = |b| - \text{hold}
$$

If no value of $k$ matches, hold is 0 and everything is safe. The condition $k < |s|$ means only a partial match counts. A complete stop string is handled by the truncation step instead.

### Worked example

The stop string is `"\n\nUser:"`, which has 7 characters. The buffer is `"answer\n\nUs"`, which has $6 + 2 + 2 = 10$ characters. Check the suffixes from the longest down:

- The last 4 characters are `"\n\nUs"`. These match the first 4 characters of `"\n\nUser:"`, so this is a partial match.
- Longer suffixes, such as the last 5 or 6 characters, do not match.

So hold $= 4$ and safe $= 10 - 4 = 6$. The server sends `"answer"` and keeps `"\n\nUs"` in the buffer.

Next, the buffer becomes `"answer\n\nUser: hi"`. Truncation finds `"\n\nUser:"` at index 6, so the clean text is `"answer"`, and the hit flag is `True`. The held characters are dropped, and nothing from the stop string is sent.

Truncation also handles several stops. For `"a END b STOP c"` with stops `["STOP", "END"]`, `END` is at index 2 and `STOP` is at index 8. The earliest is index 2, so the result is `("a ", True)`.

### Common mistakes

- **Searching only the newest token.** A stop string can span several tokens, so check the whole buffer.
- **Sending held text too early.** Once text leaves the server, it cannot be taken back.
- **Returning the stop text.** The stop string is cut off and never returned.
- **Holding back a complete match.** A full match is a hit that ends generation. The hold rule only covers partial matches.
- **Ignoring the earliest hit.** If two stops appear, cut at the one that comes first.

### How this is done in practice

Hosted APIs accept stop sequences as a request parameter, and local inference servers do too. Hugging Face Transformers has a `StoppingCriteria` interface for custom stop checks. A streaming server must apply the hold-back logic to the decoded text, because one token can contain part of a stop string, and a stop string can cross token boundaries.

### Where this shows up in real systems

Chat systems use stop strings to end the model's turn before it writes the next user message. A streaming chat screen needs the same hold-back logic, so the user never sees the first part of a stop string such as `"User:"`.

### Sources

- [Hugging Face, Text generation strategies](https://huggingface.co/docs/transformers/main/en/generation_strategies)
- [NVIDIA CUDA course chapter: LLM inference on the GPU](/modules/gpu/theory/llm-inference-on-the-gpu)

## Explanation

Truncation looks for the earliest hit across all stops. The safe length is a small suffix-prefix overlap search, the same primitive used in string matching.
