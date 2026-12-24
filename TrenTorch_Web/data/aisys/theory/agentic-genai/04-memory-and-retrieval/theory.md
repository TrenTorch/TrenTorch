# Agent Memory and Retrieval

A model sees only what fits in its context window. A long-running agent has more history than that window holds, and far more notes than it can read at once. Memory is the set of rules that decide what to keep, what to shrink, and what to fetch for each turn. Retrieval is the search that finds the few items worth showing. Both are budget problems: a fixed amount of space and a ranking that decides who gets it.

## Fitting history into the window

The simplest memory is a **sliding window**: keep the newest messages that fit the budget. Two rules apply. The system message stays. And the kept messages must be a contiguous run from the newest backwards. Skipping a short recent message to keep an older one leaves holes in the conversation. Five messages of 10 tokens with a budget of 30 keep the last three.

A **rolling summary** is gentler. Old messages are replaced by a short summary, and recent messages stay word for word. The policy is the smallest number $k$ of oldest messages to fold in, such that the rest plus the summary fits the budget, while never touching the newest $r$ messages.

Worked example. Five messages of 10 tokens each make 50 tokens, over a budget of 30. The summary is 8 tokens and $r = 2$, so $k$ can be at most 3. With $k = 1$ the total is $40 + 8 = 48$, and with $k = 2$ it is $30 + 8 = 38$. Both are over budget. With $k = 3$ it is $20 + 8 = 28$, which fits. So $k^\ast = 3$.

_Practice:_ [Context Window Trimming](problem:agentic-context-window-trimming)

_Practice:_ [Rolling Summary Policy](problem:agentic-rolling-summary-trigger)

## Scoring memories

A long agent may have thousands of memories. The Generative Agents work ranks them with three signals. **Recency** decays with time since the memory was used, as $\gamma^{\,t - t_i}$. **Importance** is a rating from 1 to 10, divided by 10. **Relevance** is the cosine similarity between the memory's embedding and the query. Cosine similarity compares the direction of two vectors and ignores their length. A weighted sum ranks the memories. With equal weights, $\gamma = 0.9$, and each term in $[0, 1]$, the score is

$$s_i = \gamma^{\,t - t_i} + \frac{I_i}{10} + \cos(q, e_i)$$

Worked example. Memory A is from this step, has importance 8, and cosine 0.2. Its score is $1 + 0.8 + 0.2 = 2.0$. Memory B is 5 steps old, has importance 3, and cosine 0.9. Its score is $0.9^5 + 0.3 + 0.9 = 1.79$. A ranks first. Its recency and importance outweigh a better match.

_Practice:_ [Memory Retrieval Scoring](problem:agentic-memory-retrieval-score)

## Chunking with overlap

An **embedding** is a list of numbers that represents a text's meaning. Documents are too long to embed whole, so they are cut into **chunks**. Cutting at fixed positions can split a sentence across two chunks, so that neither holds it whole. **Overlap** repeats the last $o$ tokens of each chunk at the start of the next. With $n$ tokens, chunk size $s$ and overlap $o$, the chunk starts are $j(s - o)$, and the count is $\lceil (n - o)/(s - o) \rceil$.

Worked example. Ten tokens, chunk size 4, overlap 1. The count is $\lceil 9/3 \rceil = 3$. The chunks are tokens $[0, 4)$, $[3, 7)$ and $[6, 10)$. Each boundary token appears in two chunks, so a sentence across a boundary is whole in at least one of them.

_Practice:_ [Overlapping Chunking](problem:agentic-overlapping-chunking)

## Diverse results

Plain top-$k$ search can return five copies of one fact. **Maximal marginal relevance** (MMR) picks one item at a time. Each candidate scores its relevance to the query, minus its similarity to what is already picked. A weight $\lambda$ between 0 and 1 sets the balance. At $\lambda = 1$ MMR is plain top-$k$, and at $\lambda = 0$ it only maximizes diversity.

$$d^\ast = \arg\max_{d \notin S}\Big[\lambda\,\text{sim}(q, d) - (1 - \lambda)\max_{s \in S}\text{sim}(d, s)\Big]$$

Worked example with $\lambda = 0.5$. Document d1 has relevance 0.9, so it is picked first. Document d2 has relevance 0.85, but it is 0.95 similar to d1. Its score is $0.5 \times 0.85 - 0.5 \times 0.95 = -0.05$. Document d3 has relevance 0.6 and similarity 0.1 to d1, so its score is $0.5 \times 0.6 - 0.5 \times 0.1 = 0.25$. d3 is picked second.

_Practice:_ [Maximal Marginal Relevance](problem:agentic-diverse-retrieval-mmr)

## Combining keyword and vector lists

Keyword search (BM25) finds exact terms and identifiers. Vector search finds paraphrases. Their scores are on different scales, so adding them is meaningless. **Reciprocal rank fusion** (RRF) uses only ranks. Each list gives a document $1/(k + \text{rank})$, with $k = 60$ as the usual choice, and the totals are sorted.

Worked example. Keyword list: A, B. Vector list: C, A. Then A scores $\frac{1}{61} + \frac{1}{62} = 0.03252$, C scores $\frac{1}{61} = 0.01639$, and B scores $\frac{1}{62} = 0.01613$. The order is A, C, B. A is near the top of both lists, so it wins without either score being calibrated.

_Practice:_ [Reciprocal Rank Fusion](problem:agentic-reciprocal-rank-fusion)

## Common mistakes

- **Dropping the system message in a trim.** The agent loses its instructions. Always keep it, and count its tokens against the budget.
- **Keeping holes in the history.** Skipping a recent message to keep an older one confuses the model. Keep a contiguous recent run.
- **Ranking memories by similarity alone.** Old but important facts drop out. Add recency and importance to the score.
- **Using zero overlap in chunks.** A sentence split at a boundary can be found in neither chunk. Use some overlap.
- **Adding BM25 and cosine scores.** The scales differ. Fuse by rank instead.

## Check yourself

1. Why must a sliding window keep a contiguous run of recent messages?
2. In the rolling-summary example, why is $k^\ast = 3$ and not 2?
3. With a chunk size of 10 and overlap 2, how many chunks does a 30-token document produce?
4. In the MMR example, why is d2 rejected even though its relevance is higher than d3's?
5. Why does RRF not need the keyword and vector scores to be calibrated?

<details class="answers">
<summary>Show answers</summary>

1. A gap in the history makes the conversation incoherent. The model would see a recent message and an older one with no link between them.
2. With $k = 2$ the total is $30 + 8 = 38$, over the budget of 30. With $k = 3$ it is $20 + 8 = 28$, which fits.
3. $\lceil (30 - 2)/(10 - 2) \rceil = \lceil 28/8 \rceil = 4$ chunks.
4. d2 is 0.95 similar to d1, which is already picked. The penalty for repeating d1's content outweighs its higher relevance.
5. RRF uses only each document's position in each list. Positions are comparable across lists even when raw scores are not.

</details>
