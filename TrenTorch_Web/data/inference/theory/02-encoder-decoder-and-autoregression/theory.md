# Encoder-Decoder, Decoder-Only & Autoregression

## The one idea to remember

A language model does one thing: given some text, it guesses the **next token**. To write a paragraph it guesses one token, adds it to the text, and guesses again.

Written as a formula, a whole text of $n$ tokens has the probability

$$P(x_1, \dots, x_n) = \prod_{t=1}^{n} P(x_t \mid x_1, \dots, x_{t-1})$$

This is the chain rule of probability, and it is exact, not an approximation. Every language model of this chapter is a machine for the factors on the right: one next-token guess for each position.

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

## How the mask and cross-attention work

Inside attention, token $i$ gets a score for every token $j$, and a softmax turns each row of scores into weights that add up to 1. The causal mask sets the score to $-\infty$ whenever $j > i$. Since $e^{-\infty} = 0$, a future token gets weight exactly zero. Here are three tokens with made-up scores (row 0 is `[1.0, 2.0, 0.5]`, row 1 is `[0.3, 1.5, 1.0]`, row 2 is `[2.0, 0.1, 0.7]`), before and after the mask, with the weights rounded to three places:

| Row | Weights with no mask | Weights with the mask |
| --- | -------------------- | --------------------- |
| 0   | 0.231, 0.629, 0.140  | 1.000, 0, 0           |
| 1   | 0.158, 0.524, 0.318  | 0.231, 0.769, 0       |
| 2   | 0.703, 0.105, 0.192  | 0.703, 0.105, 0.192   |

The first token can only look at itself, so its weight is 1. The last token sees everyone, so the mask changes nothing for it. This is what makes later caching exact: the output of position $i$ never depends on tokens after $i$.

::figure mask-before-after | Attention weights for the three-token example, without and with the causal mask. The crossed cells are the future, and every row still adds up to 1.

Fast attention kernels do not build the masked matrix and then discard half of it. They skip the blocks that lie entirely above the diagonal. For long sequences that is about half of the blocks, and the FlashAttention-2 paper reports a 1.7 to 1.8 times speedup over the same attention without the mask.

**Cross-attention** has the same formula but different sources. The queries come from the decoder's current position, while the keys and values come from the encoder's output. If the decoder has $T_d$ positions and the encoder $T_e$, the score matrix is $T_d \times T_e$. There is no mask, because the whole input is known.

The encoder output never changes while the answer is written, so the keys and values for cross-attention are computed once per input and reused at every step. For example, the large Whisper model in its paper has 32 decoder layers and width 1,280, and its encoder turns 30 seconds of audio into 1,500 vectors (a 10 ms step gives 3,000 frames, and the second convolution in the encoder's input stem has stride 2). The cross-attention cache for one audio clip is 2 (keys and values) × 32 layers × 1,500 × 1,280 × 2 bytes = 245,760,000 bytes, about 246 MB. It is fixed in size, unlike the growing cache of a decoder-only model.

::figure whisper-flow | The encoder runs once on a 30 second clip and its 1,500 vectors feed cross-attention in every decoder layer, while the decoder text grows one token per step. The cross-attention cache for one clip is 245,760,000 bytes and never grows.

## Why most chat models are decoder-only

Three practical reasons, none of them magic:

1. **One stack is simpler.** The prompt and the answer are the same kind of thing: a line of tokens. There is no second network and no cross-attention to build, tune and serve.
2. **Training is cheap per token.** With a causal mask, one pass over a text of 1,000 tokens gives about 1,000 separate lessons at once: predict token 2 from token 1, token 3 from tokens 1 to 2, and so on. This is sometimes called teacher forcing.
3. **It scales well.** The largest and best-studied models are decoder-only, so the tooling, kernels and serving tricks are too. The rest of this course is about them.

Encoder-decoder models are still the right tool when the input is clearly different from the output, such as speech to text.

### Why teacher forcing works

The training loss is the negative log of the chain-rule formula above:

$$\mathcal{L} = -\sum_{t=1}^{n} \log P(x_t \mid x_{<t})$$

Each term depends only on earlier tokens, and the causal mask enforces that. So a single forward pass computes all $n$ terms in parallel, and the model is fed the true earlier tokens, not its own guesses. At serving time the model has no true tokens to read. It must feed back its own choices, one at a time. A small mismatch between the two situations is called exposure bias, and it is one reason a model that is fluent in training can wander off in a long answer.

### A short history

- **2014:** sequence-to-sequence models (Sutskever and co-authors) used recurrent networks for translation. Bahdanau and co-authors added attention, so the decoder could look back at the input.
- **2017:** the original Transformer was an encoder-decoder built for translation.
- **2018:** BERT kept only the encoder, and the GPT line kept only the decoder.
- **2019:** T5 put every task into text in and text out with an encoder-decoder.
- **2020 onward:** large decoder-only models such as GPT-3 and, later, Llama became the usual choice for chat, and most serving engines were built around them.

## What happens inside one guess

::figure forward-pass | From token IDs to a score for every token in the vocabulary.

1. **Embedding:** each token ID is swapped for a list of numbers that describes that token.
2. **Layers:** the model processes those lists many times. **Attention** lets tokens share information. A small network called an **MLP** then works on each token separately.
3. **Scores:** at the end, every token in the vocabulary gets a score. These scores are called **logits**.

A high score means "this token fits well next".

One detail that matters later: the model produces a row of scores for **every** position in the text, but to choose the next token you only need the **last** row. In training all rows are used. In serving, only the last one is, which is why decoding can skip a lot of work. For Llama 3 8B, one row is 128,256 numbers, so skipping the other rows of an 8,192-token prompt saves about 4.2 GB of FP32 scores.

## From scores to chances

Scores can be any number, which is awkward. A function called **softmax** turns them into probabilities: all between 0 and 1, adding up to 1.

$$p_i = \frac{e^{z_i}}{\sum_j e^{z_j}}$$

In words: raise $e$ to each score, then divide by the total.

### Why this formula

Start from what we need: positive numbers that keep the order of the scores and add up to 1. Raising $e$ to the score makes every number positive, and a higher score gives a higher result. Dividing by the total makes them add up to 1. The choice of $e$ is a convenience: any base gives the same family of distributions, since $b^{z} = e^{z \ln b}$ only rescales the scores.

**Temperature** is a dial on this step. The scores are divided by it first, so $p_i = \frac{e^{z_i/T}}{\sum_j e^{z_j/T}}$. There is a simple way to see what that does. Since $e^{z_i/T} = (e^{z_i})^{1/T}$, the new probabilities are the old ones raised to the power $1/T$, then divided by their total. At $T = 0.5$ the old probabilities are squared. Check with scores $[2, 1, 0]$, whose probabilities at $T = 1$ are 0.665, 0.245 and 0.090. Squared they are 0.4426, 0.0599 and 0.0081, which add up to 0.5105. Divide each by 0.5105 and you get 0.867, 0.117 and 0.016. That matches the first row of the table below.

| Scores `[2, 1, 0]`     | first | second | third |
| ---------------------- | ----- | ------ | ----- |
| Low temperature (0.5)  | 87%   | 12%    | 2%    |
| Normal (1.0)           | 67%   | 24%    | 9%    |
| High temperature (2.0) | 51%   | 31%    | 19%   |

Low temperature makes the model cautious. High temperature makes it adventurous. As the temperature goes to zero the model always takes the top token, which is called **greedy decoding**. At $T = 0.1$ the top token already has 99.995%. As it goes to infinity, every token gets the same chance: at $T = 10$ the three tokens have 36.7%, 33.2% and 30.1%. Real code treats a temperature of 0 as a special case, because dividing by zero is not allowed.

::figure temperature-bars | The scores [2, 1, 0] at three temperatures. The top token gets 87%, 67% and 51% as the dial goes from 0.5 to 2, and the order of the bars never changes.

### Overflow and the max trick

Computers overflow on very large powers of $e$, so real code first subtracts the largest score from all of them. The probabilities stay exactly the same, because the common factor cancels in the fraction: $\frac{e^{z_i - m}}{\sum_j e^{z_j - m}} = \frac{e^{-m} e^{z_i}}{e^{-m}\sum_j e^{z_j}}$.

How bad is it without the trick? With scores `[1000, 999, 998]`, a plain `np.exp` gives `inf` three times, and `inf / inf` is `nan`. With the trick the answer is 0.665, 0.245 and 0.090, the same as for `[2, 1, 0]`, because only the gaps matter. In FP16 the largest number is 65,504, and $e^{x}$ passes it at $x = \ln 65504 \approx 11.09$. So even a score of 12 overflows in FP16. Engines therefore compute softmax in FP32, or with the max trick built in.

```python
import numpy as np

def softmax(scores, temperature=1.0):
    z = np.array(scores) / temperature      # temperature must be above 0
    e = np.exp(z - z.max())
    return e / e.sum()

print(softmax([2, 1, 0], 0.5).round(3))     # [0.867 0.117 0.016]
print(softmax([1000, 999, 998]).round(3))   # [0.665 0.245 0.09 ]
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

Multiply the chosen probabilities and you get the chain-rule value for this made-up answer: 0.41 × 0.38 × 0.55 = 0.0857. The model gave this exact three-token answer about an 8.6% chance, which shows how many different answers one prompt can have.

The model cannot guess the tenth word before it has chosen the ninth. So the steps happen one after another, and a long answer takes longer than a short one. If one step takes 7 ms, a 300-token answer needs about 300 × 7 ms = 2.1 seconds just for the generation steps. A lot of inference engineering is about making each step cheaper, or doing more useful work in each one.

Two more facts follow from this loop:

- **The same prompt can give different answers.** The choice in each step is a random draw from the probabilities, unless the temperature is 0. A small early difference changes everything after it.
- **Stopping is a decision, not an event.** The loop ends on `<eos>`, on a length limit, or on a stop string you chose. Forgetting all three is how a program runs forever.

### A loop you can run

This toy "model" is a table of which word follows which, counted from one short text. It is far too small to be useful, but the loop around it is the same loop as above.

```python
import numpy as np

text = "the cat sat on the mat . the cat saw the dog . the dog sat on the log . the cat sat on the mat ."
words = text.split()
vocab = sorted(set(words))
ix = {w: i for i, w in enumerate(vocab)}
counts = np.zeros((len(vocab), len(vocab)))
for a, b in zip(words, words[1:]):
    counts[ix[a], ix[b]] += 1
probs = counts / counts.sum(axis=1, keepdims=True).clip(min=1)

def generate(start, steps, temperature=1.0, seed=0):
    rng = np.random.default_rng(seed)
    out = [start]
    for _ in range(steps):
        row = probs[ix[out[-1]]]
        if temperature == 0:                       # greedy: special case
            nxt = int(row.argmax())
        else:
            logits = np.log(row + 1e-12) / temperature
            p = np.exp(logits - logits.max())
            p /= p.sum()
            nxt = int(rng.choice(len(vocab), p=p))
        out.append(vocab[nxt])
    return " ".join(out)

print(generate("the", 14, temperature=0))
# the cat sat on the cat sat on the cat sat on the cat sat
print(generate("the", 14, seed=0))
print(generate("the", 14, seed=1))
```

After `the`, the table says `cat` 37.5%, `dog` 25%, `mat` 25% and `log` 12.5%. Greedy always takes `cat`, and then it is stuck in the loop `cat sat on the cat sat on the`. That is the repetition problem of greedy decoding in miniature, which Holtzman and co-authors study in their paper. The two sampled runs differ from each other and from the greedy one. Their exact words depend on the NumPy version, so yours may not match, but they will differ between seeds.

## What one step costs

How long does one decoding step take, before you run anything? A back-of-the-envelope answer needs two numbers. Take Llama 3 8B with 8,030,261,248 parameters in FP16 on an H100 SXM (3.35 TB/s of memory bandwidth, and 989 TFLOP/s dense FP16, which is half of the 1,979 that NVIDIA lists with sparsity).

- **Work.** Each parameter takes one multiply and one add per token, so a step is about 2 × 8.03 × 10⁹ = 16.06 GFLOP. At 989 TFLOP/s that is 16.2 microseconds.
- **Memory.** Every parameter must be read from GPU memory at each step: 8.03 × 10⁹ × 2 bytes = 16.06 GB. At 3.35 TB/s that is 4.79 ms.

The memory time is about 300 times the compute time, so the step is limited by reading the weights, and the arithmetic units are idle most of the time: about 0.3% busy at batch size 1. The same model on an A100 80 GB SXM (about 2.0 TB/s) has a floor of 8.03 ms per step. Chapter A3 explains this properly. For now, remember the rule: **step time is at least weight bytes divided by memory bandwidth**.

Two consequences follow:

- **A 300-token answer** takes at least 300 × 4.79 ms = 1.44 s on an H100. The 7 ms used earlier is an assumed figure. A real step sits above the floor because attention, sampling and kernel launches add time.
- **Prompt and answer are very different jobs.** Processing a 1,000-token prompt in one pass needs 1,000 × 16.06 GFLOP = 16.06 TFLOP, or 16.2 ms at full speed. Writing 1,000 tokens one by one takes at least 1,000 × 4.79 ms = 4.79 s. That is 295 times longer, and 295 is also the ratio of the GPU's compute speed to its memory speed (989 ÷ 3.35). Reading the weights once and using them for many tokens is nearly free. This is the reason batching helps so much, and the reason the loop dominates cost.

::figure step-time-bars | One decode step of Llama 3 8B on an H100: 16.2 microseconds of arithmetic against 4.79 ms of reading the weights. The arithmetic bar is a sliver because the read takes about 295 times longer.

## When the loop misbehaves

**Repetition.** The greedy run above is the small version. Large models also fall into loops under greedy decoding, because a repeated phrase makes the same phrase more likely next. Sampling, or a penalty for repeated tokens, breaks the loop (Chapter B4).

**Different answers at temperature 0.** You would expect greedy decoding to be exactly repeatable, but it often is not. Floating-point addition is not associative. In FP32, adding 1 to 100,000,000 and then subtracting 100,000,000 gives 0.0, while subtracting first and then adding 1 gives 1.0. A GPU kernel sums thousands of products, and the order of those additions can change with the batch size or the split of work. The result changes in the last digits. If two tokens are almost tied, the top choice can flip, and then every later token differs, because each depends on the one before. A detailed study is listed under Going deeper.

**Probabilities that underflow.** An answer of 300 tokens with an average probability of 0.9 each has probability 0.9³⁰⁰ = 1.9 × 10⁻¹⁴. That still fits, but with an average of 0.5 you get 4.9 × 10⁻⁹¹, which becomes exactly 0 in FP32. So sequence scores are summed as logarithms: 300 × ln 0.9 = −31.6.

**No stop.** If the stop token is missing from the stop list, the loop runs to the length limit. Log the finish reason of every request.

## How libraries run the loop

- **Hugging Face Transformers.** `model.generate(input_ids, max_new_tokens=..., do_sample=True, temperature=0.7)` is the loop. With `do_sample=False` it is greedy. `temperature` must be above zero, which is the special case from the softmax section. If you write the loop yourself, the line to know is `logits = model(ids).logits[:, -1, :]`: take the last position only. For encoder-decoder classes such as `T5ForConditionalGeneration` and `WhisperForConditionalGeneration`, `generate` runs the encoder once and then loops the decoder.
- **vLLM.** You describe the choice with `SamplingParams`, for example `SamplingParams(temperature=0.0, max_tokens=300, stop=["\n\n"], seed=1)`. A temperature of 0 means greedy. The engine handles many requests in the same step, and each request carries its own sampling settings.

In both, the two numbers that matter for cost are the prompt length and the number of tokens written, which is why Chapter A1 counted tokens.

## Measuring the loop yourself

- **Per request:** prompt tokens, output tokens, time to first token, and the average time per output token after that.
- **Compare with the floor.** Compute weight bytes divided by bandwidth, for example 4.79 ms for Llama 3 8B on an H100. As a rough rule of this course, not a published standard, measured steps within about two times the floor at batch size 1 are healthy. Five times or more suggests extra work around the model, such as a slow Python loop, or to a model that has spilled out of GPU memory.
- **Finish reasons.** A high share of "length" means the stop tokens are wrong or the answers really are too long.
- **Reproducibility.** Send the same prompt 20 times at temperature 0, alone and then inside a busy server. Count how many outputs differ. Zero is healthy when the batch is the same. A few differences under load are the floating-point effect above, not a bug in your prompt.

## Common mistakes

- **Thinking the model plans the whole answer.** It commits to one token at a time and cannot take it back. Fix: ask for the structure first if the answer needs a plan.
- **Applying temperature after softmax.** It divides the scores before softmax. Dividing probabilities does nothing useful, and they would no longer add up to 1.
- **Using the whole logits matrix when decoding.** Only the last row is needed. For an 8,192-token prompt of Llama 3 8B, the rest is 4.2 GB of FP32 scores.
- **Calling an encoder-decoder model decoder-only,** or the reverse. The question to ask is whether the decoder has a second attention that reads another sequence.
- **Skipping the max trick.** `np.exp(1000)` is `inf`, and the softmax is `nan`. In FP16 the limit is a score of about 11.09. Fix: subtract the largest score first.
- **Passing temperature 0 into the formula.** Dividing by zero gives `inf` or `nan`. Fix: branch to argmax, or use the library's greedy option.
- **Multiplying 300 probabilities.** The product underflows. Fix: add log-probabilities.
- **Expecting temperature 0 to be bit-for-bit repeatable** when the batch changes. Fix: test it, and read about batch-invariant kernels if you need it.

## Check yourself

1. What does a language model predict?
2. Why must a decoder not look at later words?
3. What does a high temperature do?
4. Why can't the whole answer be produced in one step?
5. A 500-token answer with 8 ms per step: roughly how long does generation take?
6. In an encoder-decoder model, what does cross-attention connect?
7. Scores are `[3, 1, 0]`. What are the probabilities at temperature 1?
8. For the same scores at temperature 0.5, what is the top probability?
9. Llama 3 8B has 16.06 GB of FP16 weights. On an A100 with 2.0 TB/s, what is the least time for one step, and for a 300-token answer?
10. A made-up encoder-decoder model has 24 decoder layers, width 1,024 and 1,500 encoder positions. How big is its cross-attention cache for one input in FP16?

<details class="answers">
<summary>Show answers</summary>

1. The next token.
2. They have not been written yet.
3. It evens out the chances, so less likely tokens are picked more often.
4. Each token depends on the ones chosen before it.
5. About 500 × 8 ms = 4 seconds.
6. The decoder's current position to the encoder's output for the input.
7. Subtract 3 first, giving 0, -2 and -3. Then e^0 = 1, e^-2 = 0.135 and e^-3 = 0.050. The total is 1.185, so the probabilities are 84.4%, 11.4% and 4.2%.
8. Divide the scores by 0.5 to get `[6, 2, 0]`. Subtract 6 to get 0, -4 and -6. Then e^0 = 1, e^-4 = 0.0183 and e^-6 = 0.0025, so the top probability is 1 ÷ 1.0208 = 98.0%.
9. 16.06 GB ÷ 2.0 TB/s = 8.03 ms. For 300 tokens, 300 × 8.03 ms = 2.41 s.
10. 2 × 24 × 1,500 × 1,024 × 2 bytes = 147,456,000 bytes, about 147 MB.

</details>

## Going deeper

- **Vaswani et al., Attention Is All You Need (2017).** The original encoder-decoder Transformer, with the causal mask and cross-attention in full. It extends "How the mask and cross-attention work".
- **Jay Alammar, The Illustrated Transformer.** A picture-first walk through the same architecture, step by step. It extends "What happens inside one guess".
- **Sutskever, Vinyals and Le, Sequence to Sequence Learning with Neural Networks (2014).** The first widely used encoder-decoder for text. Read it with Bahdanau, Cho and Bengio, Neural Machine Translation by Jointly Learning to Align and Translate (2014), which added attention. It extends "A short history".
- **Raffel et al., T5 (2019).** Shows what a text-to-text encoder-decoder looks like at scale. It extends "Three kinds of model".
- **Radford et al., Whisper (2022).** Table 1 has the model sizes, and the text gives the 30-second window, the 10 ms step and the stride-2 convolution behind the cross-attention example. It extends "How the mask and cross-attention work".
- **Holtzman et al., The Curious Case of Neural Text Degeneration (2019).** Why greedy and plain sampling go wrong. It extends "When the loop misbehaves".
- **Dao, FlashAttention-2 (2023).** The causal-masking paragraph explains why fused kernels skip blocks above the diagonal. It extends "How the mask and cross-attention work".
- **NVIDIA, H100 Tensor Core GPU.** The bandwidth and TFLOPS rows used in "What one step costs". Note that the TFLOPS rows are listed with sparsity.
- **Hugging Face, Text generation docs.** The real parameters of `generate`, including sampling and stopping. It extends "How libraries run the loop".
- **Thinking Machines Lab, Defeating Nondeterminism in LLM Inference (2025).** Why the same prompt at temperature 0 can give different answers, and how to fix it. It extends "When the loop misbehaves".
