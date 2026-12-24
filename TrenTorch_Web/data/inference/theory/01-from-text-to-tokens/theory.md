# From Text to Tokens: Encode & Decode

## A model reads numbers, not words

A language model is a very large calculator. It cannot read the letters in "cat". So before your text reaches the model, it is turned into a list of numbers, and the model's answer is turned back into text.

- **Encode:** text in, numbers out. `"the cat sat"` might become `[12, 857, 402]`.
- **Decode:** numbers in, text out.

Each piece of text that gets its own number is called a **token**, and the number is its **token ID**. The fixed list of all tokens is the **vocabulary**. Think of it as a dictionary where every entry has a page number.

The model only works with the vocabulary it was trained on. Give it numbers from a different dictionary and it reads the wrong entries, without any error message. The tokenizer and the model are a matched pair.

## What counts as one token

A token is usually a whole common word, or a piece of a rarer word. `"cat"` is likely one token. `"unbelievable"` might be three: `un`, `believ`, `able`.

Why not use something simpler?

| One token per... | The problem                                                       |
| ---------------- | ----------------------------------------------------------------- |
| letter           | Text becomes very long, and long text is slow and costly to run   |
| word             | There are too many words, and a new word or typo has no number    |
| piece of a word  | A good middle: short enough, and any word can be built from parts |

This "pieces of words" idea is called **subword tokenization**.

## How the pieces are chosen

The most common method is **Byte-Pair Encoding (BPE)**, and it is simple. Start with single characters. Find the two neighbours that appear together most often, and glue them into one new piece. Repeat thousands of times.

If a training text is full of "newest" and "widest", the letters `e` and `s` sit together very often, so they are glued into `es`. Then `es` and `t` are glued into `est`.

::figure bpe-merges | The word "newest" shrinking from six pieces to two.

Press the button below and watch it happen, one merge at a time.

::viz bpe | Byte-pair merging on your own text

Two things are worth knowing:

1. **The order of the merges is the tokenizer.** To encode new text, the tokenizer replays the same merges in the same order. A different list of merges gives different tokens, so you can never swap one tokenizer for another on a trained model.
2. **The space is usually part of the token.** `"hello"` and `" hello"` have different IDs. That is why a prompt ending in a stray space can change the model's answer: the model sees an unusual token at the very end.

## Bytes: how no word is ever "unknown"

Early tokenizers started from characters, and a character they had never seen became an `<unk>` (unknown) token. **Byte-level BPE**, used by GPT-2 and most models since, starts from the 256 possible byte values instead. Every piece of text, in any language, including emoji, is a sequence of bytes, so any input can be encoded. The merges then glue the common byte sequences into bigger pieces.

The price is that a rare character can cost several tokens. The Euro sign `€` is three bytes in UTF-8, so a tokenizer that has not learned to merge it spends up to three tokens on it.

## A tiny tokenizer you can read

This one splits on spaces. Real tokenizers split into word pieces, but the idea is the same.

```python
vocab = {"<unk>": 0, "hello": 1, "world": 2}
id_to_token = {0: "<unk>", 1: "hello", 2: "world"}

def encode(text):
    return [vocab.get(word, 0) for word in text.split()]

def decode(ids):
    return " ".join(id_to_token[i] for i in ids)

encode("hello there world")   # [1, 0, 2]
decode([1, 2])                # "hello world"
```

`<unk>` means "unknown". The word "there" is not in the vocabulary, so it becomes 0 and is lost. Notice that `decode(encode(text))` does not give the text back. A byte-level tokenizer fixes exactly this: for it, decoding an encoding returns the original bytes.

## Special tokens

A few tokens are not words at all. They are signals.

| Token   | Meaning                                              |
| ------- | ---------------------------------------------------- |
| `<bos>` | The text starts here                                 |
| `<eos>` | I have finished answering                            |
| `<pad>` | Empty filler, to make short inputs as long as others |

`<eos>` matters most. It is the model's way of saying "stop". If the program does not recognise it, the model keeps writing until it hits a length limit.

In a chat, more signal tokens mark who is speaking. The rule that arranges a conversation into one line of tokens is called the **chat template**. Each model family has its own, and the model was trained with it. Sending the right words in the wrong template usually still works, but quality quietly drops.

## Vocabulary size is a trade-off

A bigger vocabulary means each sentence needs fewer tokens, which means fewer steps to generate and a longer effective context. It also means a bigger table inside the model.

**Worked example.** Llama 3 8B has a vocabulary of 128,256 tokens and a hidden width of 4,096. The table that turns a token ID into a vector has 128,256 × 4,096 = 525,336,576 numbers. At 2 bytes each (FP16) that is **1.05 GB**. The model also has an output table of the same size that turns the final vector back into a score for every token, so together they hold about 1.05 billion of the model's 8 billion parameters.

Compare Llama 2, with 32,000 tokens: the same table is 4× smaller. But the same English sentence needs more tokens, and text in many other languages needs far more. The Llama 3 paper reports that its larger vocabulary compresses text better than Llama 2's, which is one reason it was grown.

There is a second cost at generation time. After every step the model computes one score for each of the 128,256 tokens and then samples from them. That is a real piece of work, and the next chapters come back to it.

## Showing text while it is being written

Chat apps display the answer piece by piece. One catch: some characters, such as emoji, are stored as several bytes, and those bytes can land in different tokens. Half an emoji cannot be shown.

::figure utf8-stream | The program waits until all the pieces of the character have arrived.

So the program holds back the incomplete part for a moment. If it did not, you would see the replacement mark `�` flash on screen and then fix itself.

## Why tokens are the unit everyone counts

Speed, memory, length limits and price are all measured in tokens. A rough guide for English is that one token is about three quarters of a word, so a 2,000-word article is around 2,700 tokens. Code, numbers and many other languages use more tokens for the same meaning, sometimes two or three times more. That means the same question can cost more, and fit less, in one language than in another. To know the real number, run the model's own tokenizer. Another model's counter can be wrong by 10% or more.

## Common mistakes

- **Mixing tokenizers.** Encoding with one tokenizer and feeding a model trained with another gives fluent-looking garbage and no error.
- **Adding `<bos>` twice.** Many chat templates already add it, and the tokenizer adds it again by default. The model sees two start signals and behaves slightly worse.
- **Counting words, not tokens**, when you check whether a prompt fits the context length.
- **Cutting a token in the middle** when you truncate a stream by bytes or characters. Always cut between tokens.
- **Ignoring `<eos>`** in your own generation loop, so the model never stops.

## In real systems

Serving engines such as vLLM and TensorRT-LLM take the tokenizer from the model's own files and run it on the CPU. For very short requests that CPU work can be a visible part of the latency, so engines tokenize in a separate process or in a batch. Streaming APIs hold back incomplete UTF-8 bytes exactly as the figure above shows.

## Check yourself

1. What is a token?
2. Why not give every whole word its own number?
3. What does `<eos>` do?
4. Why might a chat app wait before showing an emoji?
5. A model has a vocabulary of 50,000 and a hidden width of 2,048. How big is its input table in FP16?
6. Why can byte-level BPE never produce `<unk>`?

<details class="answers">
<summary>Show answers</summary>

1. A piece of text, often a word or part of a word, that has its own ID number.
2. There are too many words, and new words or typos would have no number.
3. It tells the program that the answer is complete.
4. The emoji may be split across several tokens, and part of it cannot be displayed.
5. 50,000 × 2,048 = 102.4 million numbers, so 204.8 MB at 2 bytes each.
6. Every input is a sequence of bytes, and the 256 byte values are always in the vocabulary, so any text can be spelled out even if no larger piece matches.

</details>
