# Encoder-Decoder, Decoder-Only & Autoregression

## The one idea to remember

A language model does one thing: given some text, it guesses the **next token**. To write a paragraph it guesses one token, adds it to the text, and guesses again.

## Three kinds of model

The difference between them is which words each word is allowed to look at. This "looking at other words" is called **attention**.

| Kind            | Can a word look at later words?    | Used for                    | Examples         |
| --------------- | ---------------------------------- | --------------------------- | ---------------- |
| Encoder-only    | Yes, it sees everything            | Understanding, searching    | BERT             |
| Encoder-decoder | Yes in the input, no in the output | Translation, speech to text | T5, Whisper      |
| Decoder-only    | No, only earlier words             | Chat and code               | Llama, Qwen, GPT |

::figure architectures | A coloured square means "this word may look at that one".

An **encoder** reads a whole input to understand it. A **decoder** writes output one token at a time, so it must not look at words it has not written yet. The rule that blocks the future is called the **causal mask**.

An encoder-decoder model has both. The encoder reads the input once and produces a set of vectors. The decoder then writes the answer, and at every step it also looks back at those encoder vectors through a second kind of attention called **cross-attention**. Translation fits this shape naturally: read the whole French sentence, then write the English one. Whisper works the same way, with audio as the input.

## Why most chat models are decoder-only

Three practical reasons, none of them magic:

1. **One stack is simpler.** The prompt and the answer are the same kind of thing: a line of tokens. There is no second network and no cross-attention to build, tune and serve.
2. **Training is cheap per token.** With a causal mask, one pass over a text of 1,000 tokens gives 1,000 separate lessons at once: predict token 2 from token 1, token 3 from tokens 1 to 2, and so on. This is sometimes called teacher forcing.
3. **It scales well.** The largest and best-studied models are decoder-only, so the tooling, kernels and serving tricks are too. The rest of this course is about them.

Encoder-decoder models are still the right tool when the input is clearly different from the output, such as speech to text.

## What happens inside one guess

::figure forward-pass | From token IDs to a score for every token in the vocabulary.

1. **Embedding:** each token ID is swapped for a list of numbers that describes that token.
2. **Layers:** the model processes those lists many times. **Attention** lets tokens share information. A small network called an **MLP** then works on each token separately.
3. **Scores:** at the end, every token in the vocabulary gets a score. These scores are called **logits**.

A high score means "this token fits well next".

One detail that matters later: the model produces a row of scores for **every** position in the text, but to choose the next token you only need the **last** row. In training all rows are used. In serving, only the last one is, which is why decoding can skip a lot of work.

## From scores to chances

Scores can be any number, which is awkward. A function called **softmax** turns them into probabilities: all between 0 and 1, adding up to 1.

$$p_i = \frac{e^{z_i}}{\sum_j e^{z_j}}$$

In words: raise $e$ to each score, then divide by the total.

**Temperature** is a dial on this step. The scores are divided by it first.

| Scores `[2, 1, 0]`     | first | second | third |
| ---------------------- | ----- | ------ | ----- |
| Low temperature (0.5)  | 87%   | 12%    | 2%    |
| Normal (1.0)           | 67%   | 24%    | 9%    |
| High temperature (2.0) | 51%   | 31%    | 19%   |

Low temperature makes the model cautious. High temperature makes it adventurous. As the temperature goes to zero the model always takes the top token, which is called **greedy decoding**. Real code treats a temperature of 0 as a special case, because dividing by zero is not allowed.

::viz sampler | Move the temperature slider and watch the bars

Computers overflow on very large powers of $e$, so real code first subtracts the largest score from all of them. The probabilities stay exactly the same, because the common factor cancels in the fraction.

```python
import numpy as np

def softmax(scores, temperature=1.0):
    z = np.array(scores) / temperature      # temperature must be above 0
    e = np.exp(z - z.max())
    return e / e.sum()
```

## Writing one token at a time

This repeating process is called **autoregression**: each new token is predicted from everything before it.

```python
ids = encode("The sky is")
for _ in range(20):                # write at most 20 tokens
    next_id = pick(model(ids))     # guess the next one
    ids.append(next_id)            # add it to the text
    if next_id == EOS_ID:          # the model says it is done
        break
```

Here is a trace of the first steps. The candidate scores are made up, but the shape of the process is real.

| Step | Text so far        | Top candidates (probability)    | Chosen  |
| ---- | ------------------ | ------------------------------- | ------- |
| 1    | `The sky is`       | ` blue` (0.41), ` clear` (0.12) | ` blue` |
| 2    | `The sky is blue`  | `.` (0.38), ` and` (0.22)       | `.`     |
| 3    | `The sky is blue.` | `<eos>` (0.55), ` The` (0.14)   | `<eos>` |

The model cannot guess the tenth word before it has chosen the ninth. So the steps happen one after another, and a long answer takes longer than a short one. If one step takes 7 ms, a 300-token answer needs about 300 × 7 ms = 2.1 seconds just for the generation steps. A lot of inference engineering is about making each step cheaper, or doing more useful work in each one.

Two more facts follow from this loop:

- **The same prompt can give different answers.** The choice in each step is a random draw from the probabilities, unless the temperature is 0. A small early difference changes everything after it.
- **Stopping is a decision, not an event.** The loop ends on `<eos>`, on a length limit, or on a stop string you chose. Forgetting all three is how a program runs forever.

## Common mistakes

- **Thinking the model "plans" the whole answer.** It commits to one token at a time and cannot take it back.
- **Applying temperature after softmax.** It divides the scores before softmax. Dividing the probabilities does nothing useful.
- **Using the whole logits matrix when decoding.** Only the last row is needed.
- **Calling an encoder-decoder model "decoder-only"** or the reverse. The question to ask is whether the decoder has a second attention that reads another sequence.

## Check yourself

1. What does a language model predict?
2. Why must a decoder not look at later words?
3. What does a high temperature do?
4. Why can't the whole answer be produced in one step?
5. A 500-token answer with 8 ms per step: roughly how long does generation take?
6. In an encoder-decoder model, what does cross-attention connect?

<details class="answers">
<summary>Show answers</summary>

1. The next token.
2. They have not been written yet.
3. It evens out the chances, so less likely tokens are picked more often.
4. Each token depends on the ones chosen before it.
5. About 500 × 8 ms = 4 seconds.
6. The decoder's current position to the encoder's output for the input.

</details>
