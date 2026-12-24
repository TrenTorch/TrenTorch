# From Text to Tokens: Encode & Decode

## A model reads numbers, not words

A language model is a very large calculator. It cannot read the letters in "cat". So before your text reaches the model, it is turned into a list of numbers, and the model's answer is turned back into text.

- **Encode:** text in, numbers out. `"the cat sat"` might become `[12, 857, 402]`.
- **Decode:** numbers in, text out.

Each piece of text that gets its own number is called a **token**, and the number is its **token ID**. The fixed list of all tokens is the **vocabulary**. Think of it as a dictionary where every entry has a page number.

The model only works with the vocabulary it was trained on. Give it numbers from a different dictionary and it reads the wrong entries, without any error message. The tokenizer and the model are a matched pair.

A token is usually a whole common word, or a piece of a rarer word. `"cat"` is likely one token. `"unbelievable"` might be three: `un`, `believ`, `able`. Why not use something simpler?

| One token per... | The problem                                                       |
| ---------------- | ----------------------------------------------------------------- |
| letter           | Text becomes very long, and long text is slow and costly to run   |
| word             | There are too many words, and a new word or typo has no number    |
| piece of a word  | A good middle: short enough, and any word can be built from parts |

This "pieces of words" idea is called **subword tokenization**. Length matters because a transformer generates one token per step and stores data for every token it has seen, so twice the tokens costs about twice the steps and twice the memory. Chapters A3 and B3 give the numbers.

## How the pieces are chosen

The most common method is **Byte-Pair Encoding (BPE)**, and it is simple. Start with single characters. Find the two neighbours that appear together most often, and glue them into one new piece. Repeat thousands of times.

If a training text is full of "newest" and "widest", the letters `e` and `s` sit together very often, so they are glued into `es`. Then `es` and `t` are glued into `est`.

::figure bpe-merges | The word "newest" shrinking from six pieces to two.

Two things are worth knowing about the merges:

1. **The order of the merges is the tokenizer.** To encode new text, the tokenizer replays the same merges in the same order. A different list of merges gives different tokens, so you can never swap one tokenizer for another on a trained model.
2. **The space is usually part of the token.** `"hello"` and `" hello"` have different IDs. That is why a prompt ending in a stray space can change the model's answer: the model sees an unusual token at the very end.

## Training BPE by hand

The figure shows the idea. Here is the whole algorithm, with real output. Take a tiny training text in which each word has a count: `low` 5 times, `lower` 2 times, `newest` 6 times and `widest` 3 times. Each step does three things:

1. Count every pair of neighbouring pieces in every word, weighted by how often the word occurs.
2. Take the pair with the highest count and record it as the next merge.
3. Rewrite every word with that pair glued together.

```python
from collections import Counter

corpus = {"low": 5, "lower": 2, "newest": 6, "widest": 3}   # word -> how often
words = {tuple(w): n for w, n in corpus.items()}            # word -> list of pieces
merges = []

def apply_merge(symbols, a, b):
    out, i = [], 0
    while i < len(symbols):
        if i + 1 < len(symbols) and symbols[i] == a and symbols[i + 1] == b:
            out.append(a + b)
            i += 2
        else:
            out.append(symbols[i])
            i += 1
    return tuple(out)

for step in range(1, 7):
    pairs = Counter()
    for symbols, n in words.items():
        for a, b in zip(symbols, symbols[1:]):
            pairs[(a, b)] += n
    (a, b), count = pairs.most_common(1)[0]
    merges.append((a, b))
    words = {apply_merge(s, a, b): n for s, n in words.items()}
    print(step, f"{a}+{b}", count, [" ".join(s) for s in words])
```

It prints one line per merge. In a table:

| Step | Merge | Count | `newest`   | `widest`   |
| ---- | ----- | ----- | ---------- | ---------- |
| 1    | e+s   | 9     | n e w es t | w i d es t |
| 2    | es+t  | 9     | n e w est  | w i d est  |
| 3    | l+o   | 7     | n e w est  | w i d est  |
| 4    | lo+w  | 7     | n e w est  | w i d est  |
| 5    | n+e   | 6     | ne w est   | w i d est  |
| 6    | ne+w  | 6     | new est    | w i d est  |

Check step 1 by hand. The pair `e s` appears once in `newest` (6 times) and once in `widest` (3 times), so its count is 6 + 3 = 9. The pair `s t` also scores 9, a tie. Python's `most_common` keeps the pair it saw first, so `e+s` wins. Real trainers need a fixed rule for ties too, and the rule becomes part of the tokenizer. Step 3 is `l+o` with 5 + 2 = 7, from `low` and `lower`.

::figure bpe-training | The four training words after each of the six merges. The highlighted box is the piece that merge just made, and the pair counts 9, 9, 7, 7, 6, 6 match the table.

Real training stops after a chosen number of merges, and that number decides the vocabulary size.

## Encoding new text

Training is done once. Encoding runs on every request. It has two stages.

**Stage 1: split into chunks.** Real tokenizers first cut the text into chunks with a pattern, so that merges never cross a word boundary. The GPT-2 pattern:

```text
's|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+
```

It keeps contractions together, makes a word with its leading space one chunk (`" hello"`), groups digits and punctuation, and leaves the last space of a run of spaces to join the next word. Different model families use different patterns, which is one more reason a tokenizer is not interchangeable.

**Stage 2: replay the merges inside each chunk.** Start with the chunk as single characters (or bytes), then apply the learned merges in the order they were learned. This continues the script above:

```python
def encode(word):
    symbols = tuple(word)
    for a, b in merges:                  # replay the merges in the learned order
        symbols = apply_merge(symbols, a, b)
    return list(symbols)

print(encode("lowest"))                  # ['low', 'est']
print(encode("es") + encode("t"), encode("est"))   # ['es', 't'] ['est']
```

`lowest` never appeared in the training text, yet it is built from two known pieces. That is the point of subword tokens.

The second print is a warning. Encoding two halves of a text separately can give different IDs from encoding the whole, because a merge can join the end of the first half to the start of the second. Do not build a prompt by joining token lists of fragments.

Real implementations are faster than this loop. They merge the best-ranked pair that is present, and cache the result for each chunk, since the same words repeat. The result is the same.

Decoding is easy by comparison. Each token ID maps to a byte string. Decoding joins the byte strings and reads the result as UTF-8 text. That last step is why decoding a single token can fail, as the streaming section shows.

## Unknown words and bytes

Here is the smallest possible tokenizer. It splits on spaces. Real tokenizers split into word pieces, but the idea is the same.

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

`<unk>` means "unknown". The word "there" is not in the vocabulary, so it becomes 0 and is lost. Notice that `decode(encode(text))` does not give the text back.

Early subword tokenizers started from characters, and a character they had never seen became an `<unk>` token. **Byte-level BPE**, used by GPT-2 and most models since, starts from the 256 possible byte values instead. Every piece of text, in any language, including emoji, is a sequence of bytes, so any input can be encoded. The merges then glue the common byte sequences into bigger pieces. For a byte-level tokenizer, decoding an encoding returns the original bytes.

The price is that a rare character can cost several tokens. UTF-8 stores each character in 1 to 4 bytes:

| Text   | Characters | UTF-8 bytes | Most tokens it can cost, if no merge applies |
| ------ | ---------- | ----------- | -------------------------------------------- |
| `a`    | 1          | 1           | 1                                            |
| `é`    | 1          | 2           | 2                                            |
| `€`    | 1          | 3           | 3                                            |
| `😀`   | 1          | 4           | 4                                            |
| `你好` | 2          | 6           | 6                                            |
| `नमस्ते` | 6          | 18          | 18                                           |

A tokenizer trained on mostly English has few merges for Devanagari or Chinese, so those texts come close to the right-hand column. One trained on those languages has merges for them and needs far fewer tokens. This is why tokenizers differ in cost across languages.

## Special tokens and chat templates

A few tokens are not words at all. They are signals.

| Token   | Meaning                                              |
| ------- | ---------------------------------------------------- |
| `<bos>` | The text starts here                                 |
| `<eos>` | I have finished answering                            |
| `<pad>` | Empty filler, to make short inputs as long as others |

`<eos>` matters most. It is the model's way of saying "stop". If the program does not recognise it, the model keeps writing until it hits a length limit.

In a chat, more signal tokens mark who is speaking. The rule that arranges a conversation into one line of tokens is called the **chat template**. Each model family has its own, and the model was trained with it. Sending the right words in the wrong template usually still works, but quality quietly drops.

The names differ between families. Llama 3 uses `<|begin_of_text|>`, `<|start_header_id|>`, `<|end_header_id|>`, `<|eot_id|>` and `<|end_of_text|>`. A one-turn Llama 3 chat looks like this (the blank line after each header is two newline characters):

```text
<|begin_of_text|><|start_header_id|>system<|end_header_id|>

You are a helpful assistant.<|eot_id|><|start_header_id|>user<|end_header_id|>

What is a token?<|eot_id|><|start_header_id|>assistant<|end_header_id|>

```

The text ends right after the assistant header, and the model writes from there. Meta's reference code builds the same layout. It ends its turn with `<|eot_id|>` ("end of turn"), which is not `<|end_of_text|>`. An engine that only stops on `<|end_of_text|>` keeps asking for more after the model has finished.

::figure chat-template | A one-turn Llama 3 chat as tokens. The text stops right after the assistant header, so the model writes the answer and then its own end-of-turn token.

In Hugging Face you do not write this by hand. `tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)` builds the text from the template stored with the model. That text already has the start-of-text token, so tokenize it with `add_special_tokens=False`, or a second one is added.

One safety point: if your encoder turns the string `<|eot_id|>` inside a user message into the real special token, a user can fake the end of a turn. Test how your tokenizer treats special-token strings in untrusted input.

## Vocabulary size is a trade-off

A bigger vocabulary means each sentence needs fewer tokens, which means fewer steps to generate and a longer effective context. It also means a bigger table inside the model.

**Worked example.** Llama 3 8B has a vocabulary of 128,256 tokens and a hidden width of 4,096. The table that turns a token ID into a vector has 128,256 × 4,096 = 525,336,576 numbers. At 2 bytes each (FP16) that is **1.05 GB**. An output table of the same size turns the final vector back into a score for every token, so together they hold about 1.05 billion of the model's 8 billion parameters.

Llama 2 has 32,000 tokens, so its table is 4× smaller (131,072,000 numbers, 262 MB). But the same sentence needs more tokens, and text in many other languages needs far more.

### Counting all the parameters

You can rebuild the 8 billion from the model's shape: 32 layers, 32 query heads, 8 key-value heads, head size 128, hidden width 4,096, feed-forward width 14,336. One layer holds:

- Attention: query 4,096 × 4,096, key 4,096 × 1,024, value 4,096 × 1,024, output 4,096 × 4,096. Key and value are narrow because there are only 8 key-value heads (8 × 128 = 1,024). Total 41,943,040.
- Feed-forward network: three matrices of 4,096 × 14,336. Total 176,160,768.
- Two normalisation vectors of 4,096 each: 8,192.

That is 218,112,000 per layer, and 32 layers give 6,979,584,000. Add the input table (525,336,576), the output table (525,336,576) and one final normalisation vector (4,096):

$$6{,}979{,}584{,}000 + 525{,}336{,}576 + 525{,}336{,}576 + 4{,}096 = 8{,}030{,}261{,}248$$

So the two vocabulary tables are 13.1% of Llama 3 8B. In Llama 3 70B (hidden width 8,192) each table has 1,050,673,152 numbers, and the two are 3.0% of its 70.55 billion parameters. A big vocabulary is cheap for a big model and noticeable for a small one. Some small models use one table for both jobs (tied embeddings). Llama 3 8B does not: the sum above only reaches 8.03 billion with two tables.

::figure param-split | The 8,030,261,248 parameters of Llama 3 8B: input table 0.53B, 32 layers 6.98B, output table 0.53B. The two red vocabulary tables are 13.1% of the model.

### How vocabularies grew

- **2019, GPT-2:** byte-level BPE. Its vocabulary is 50,257 tokens: 256 byte values, 50,000 merges and one end-of-text token.
- **Llama 1 and 2:** a SentencePiece BPE tokenizer with 32,000 tokens that splits numbers into single digits.
- **2024, Llama 3:** 128,256 tokens (128,000 ordinary and 256 special). The paper says 100K come from the tiktoken tokenizer and 28K were added for other languages, and that compression on English rose from 3.17 to 3.94 characters per token.

## What the vocabulary costs at every step

The output table is used again for every token generated. After the last layer the model multiplies one vector of 4,096 numbers by it, to get a score for each of the 128,256 tokens. These scores are the **logits** (Chapter A2 explains them). For Llama 3 8B, per generated token:

- **Work:** 2 × 4,096 × 128,256 = 1.05 billion operations (each multiply also needs an add).
- **Memory read:** the whole 1.05 GB output table, at best 0.31 ms at 3.35 TB/s (an H100 SXM). The full FP16 model is 16.06 GB, which takes 4.8 ms to read once, so the output table is 6.5% of every decode step.
- **Result size:** 128,256 FP32 scores are 513 KB. For a batch of 256 sequences that is 131 MB each step, and the engine must pick a token from each row.

Chapter A3 explains why decoding is limited by memory reads. The point here: a larger vocabulary makes every step a little slower, and the gain is fewer steps.

The cost explodes if you compute scores for every position of the prompt. An 8,192-token prompt would give 8,192 × 128,256 × 4 bytes = 4.2 GB of FP32 logits, and 8.6 TFLOPs of extra work, for rows nobody reads. Only the last row picks the next token, so good engines compute the output table for the last position only during prefill. Training is different: it needs every row for its loss.

## Showing text while it is being written

Chat apps display the answer piece by piece. One catch: some characters, such as emoji, are stored as several bytes, and those bytes can land in different tokens. Half an emoji cannot be shown.

::figure utf8-stream | The program waits until all the pieces of the character have arrived.

So the program holds back the incomplete part. If it did not, you would see the replacement mark `�`. Worse, if you decode each token alone and join the strings, the mark stays for good. Run this to see both ways:

```python
import codecs

chunks = [b"Hi ", b"\xf0\x9f", b"\x98", b"\x80", b"!"]   # one chunk per step

text = ""
for c in chunks:
    text += c.decode("utf-8", errors="replace")           # naive: decode each alone
print(repr(text))                                         # 'Hi ���!'

dec = codecs.getincrementaldecoder("utf-8")()
text = ""
for c in chunks:
    text += dec.decode(c)                                 # keeps unfinished bytes
print(repr(text))                                         # 'Hi 😀!'
```

The incremental decoder returns an empty string until the last byte of the emoji arrives. The comments show what the script prints.

Tokenizers add a second wrinkle: some drop or add a leading space when you decode one ID alone. A common fix is to decode a short window of recent tokens, decode the same window without the newest token, and show only the difference, holding it back if it ends in an unfinished character. This costs a little CPU for every token streamed.

## Tokens are the unit everyone counts

Speed, memory, length limits and price are all measured in tokens. A rough guide for English is that one token is about three quarters of a word, or about four characters. A 2,000-word article is then around 2,700 tokens (2,000 ÷ 0.75 = 2,667). Code, numbers and many other languages use more tokens for the same meaning, sometimes two or three times more, so the same question can cost more, and fit less, in one language than in another. To know the real number, run the model's own tokenizer. A counter built for another model gives a different count.

### A back-of-the-envelope recipe

1. **Tokens.** English: words ÷ 0.75. Other text: use a factor you measured.
2. **Fits?** Prompt tokens plus allowed output tokens must be within the context length.
3. **Memory.** Llama 3 8B stores 2 × 32 layers × 8 heads × 128 × 2 bytes = 131,072 bytes (128 KiB) of keys and values per token (Chapter B3 explains the formula). Multiply by the token count.
4. **Time.** Output tokens × time per step. At an assumed 7 ms per step, 533 tokens (400 English words) take 3.7 seconds.

Here is the same 2,000-word article, and a 400-word answer, if the language needs 1×, 2× or 3× as many tokens as English:

| Token factor | Article tokens | KV cache (Llama 3 8B) | Words in an 8,192-token window | 400-word answer at 7 ms per step |
| ------------ | -------------- | --------------------- | ------------------------------ | -------------------------------- |
| 1×           | 2,667          | 333 MiB               | 6,144                          | 3.7 s                            |
| 2×           | 5,333          | 667 MiB               | 3,072                          | 7.5 s                            |
| 3×           | 8,000          | 1,000 MiB             | 2,048                          | 11.2 s                           |

The factor multiplies memory and time alike. A tokenizer that handles a language poorly makes the same model on the same GPU slower and costlier for that language.

## Measuring tokens in your own system

Do not trust the rough guide. Measure. For each request, log the prompt tokens, the generated tokens, the finish reason and the time spent tokenizing. The OpenAI chat API returns the token counts in the `usage` field of the response (`prompt_tokens` and `completion_tokens`), and vLLM's OpenAI-compatible server defines the same fields.

**Characters per token.** Divide the characters of the prompt by its prompt tokens. For ordinary English prose a healthy value is around 4 (the Llama 3 paper reports 3.94 on its sample). A value near 1 to 2 on English means something is wrong: the wrong tokenizer, a prompt full of numbers or code, or text escaped or encoded twice. For another language, compare with your own test set.

**Finish reason.** If many answers end at the length limit instead of a stop token, the stop tokens are not set up (the `<|eot_id|>` problem above). It shows up as high cost and rambling output.

**Tokenizer time.** Serving engines such as vLLM load the tokenizer from the model's own files and run it in the API server process, on the CPU, before the GPU sees the request. For very long prompts or many parallel requests it can become a visible part of the time to first token. Measure it apart from the GPU time.

Also look at the actual pieces once (in Hugging Face, `tokenizer.convert_ids_to_tokens(ids)`). A number cut into three tokens explains a lot.

## Common mistakes

- **Mixing tokenizers.** Encoding with one tokenizer and feeding a model trained with another gives fluent-looking garbage and no error. Fix: load the tokenizer from the same repository as the weights.
- **Adding `<bos>` twice.** The chat template adds it, and the tokenizer adds it again by default. Fix: tokenize templated text with `add_special_tokens=False`.
- **Counting words, not tokens.** A 6,000-word English document is about 8,000 tokens, and 20,000 if the language needs 2.5× as many. Fix: count with the model's tokenizer.
- **Decoding each token alone** and joining the strings. Emoji come out as `�` for good. Fix: use an incremental decoder.
- **Ignoring the end-of-turn token.** Llama 3 instruct ends a turn with `<|eot_id|>`, not only `<|end_of_text|>`, so the model never seems to stop. Fix: stop on every end token the model uses, plus a length limit.
- **Encoding pieces separately and joining the IDs.** `encode("es") + encode("t")` is `['es', 't']`, but `encode("est")` is `['est']`. Fix: build the full text, then encode it once.

## Check yourself

1. What is a token?
2. Why not give every whole word its own number?
3. What does `<eos>` do?
4. Why might a chat app wait before showing an emoji?
5. A model has a vocabulary of 50,000 and a hidden width of 2,048. How big is its input table in FP16?
6. Why can byte-level BPE never produce `<unk>`?
7. In the training text of the BPE section, how many times does the pair `l o` occur?
8. A 6,000-word English document is 6,000 ÷ 0.75 tokens. A language needs 2.5× as many tokens. How many tokens is the document there, and how much Llama 3 8B KV cache (128 KiB per token) does it need?
9. Llama 3 70B has a vocabulary of 128,256 and hidden width 8,192. How many numbers are in its two vocabulary tables together, and what share of its 70.55 billion parameters is that?
10. A server decodes 128 sequences at once and keeps FP32 logits for 128,256 tokens. How many megabytes is that per step? How many gigabytes if it kept logits for all 4,096 positions of one prompt?

<details class="answers">
<summary>Show answers</summary>

1. A piece of text, often a word or part of a word, that has its own ID number.
2. There are too many words, and new words or typos would have no number.
3. It tells the program that the answer is complete.
4. The emoji may be split across several tokens, and part of it cannot be displayed.
5. 50,000 × 2,048 = 102.4 million numbers, so 204.8 MB at 2 bytes each.
6. Every input is a sequence of bytes, and the 256 byte values are always in the vocabulary, so any text can be spelled out even if no larger piece matches.
7. 7 times: 5 from `low` and 2 from `lower`.
8. 6,000 ÷ 0.75 = 8,000 tokens, and 8,000 × 2.5 = 20,000 tokens. The KV cache is 20,000 × 131,072 bytes = 2,500 MiB (about 2.44 GiB). English needs 1,000 MiB.
9. 128,256 × 8,192 = 1,050,673,152 per table, so 2,101,346,304 together. That is 2,101,346,304 ÷ 70,553,706,496 = 3.0%.
10. 128 × 128,256 × 4 bytes = 65.7 MB. For 4,096 positions: 4,096 × 128,256 × 4 = 2.10 GB, for one prompt alone, which is why only the last row is kept.

</details>

## Going deeper

- **Sennrich, Haddow and Birch, Neural Machine Translation of Rare Words with Subword Units (2016).** The paper that applied byte-pair encoding to word segmentation in neural models. It extends "How the pieces are chosen" and "Training BPE by hand".
- **Radford et al., Language Models are Unsupervised Multitask Learners (GPT-2, 2019).** Section 2.2 explains byte-level BPE and the pre-splitting rule. It extends "Encoding new text" and "Unknown words and bytes".
- **Kudo and Richardson, SentencePiece (2018).** The library behind the Llama 1 and 2 tokenizers. It extends "How vocabularies grew".
- **Llama Team, The Llama 3 Herd of Models (2024).** The tokenizer section gives the 128K vocabulary and the compression figures. It extends "Vocabulary size is a trade-off".
- **Hugging Face, Chat templates.** How a template is stored with the model and applied. It extends "Special tokens and chat templates".
- **Hugging Face LLM Course, Byte-Pair Encoding tokenization.** A BPE walk-through with code, close to the toy example here. It extends "Training BPE by hand".
- **Andrej Karpathy, minbpe.** A short byte-level BPE tokenizer in Python. It extends "Encoding new text".
- **OpenAI, tiktoken.** A fast open BPE tokenizer. The Llama 3 paper says 100K of its tokens come from the tiktoken tokenizer. It extends "Measuring tokens in your own system".
- **Touvron et al., Llama 2 (2023).** The tokenizer paragraph states the SentencePiece BPE, digit splitting, byte fallback and 32k vocabulary. It extends "How vocabularies grew".
- **Meta, llama3 repository, `tokenizer.py`.** The reference code for the Llama 3 special tokens, the 256 reserved slots and the chat layout. It extends "Special tokens and chat templates".
