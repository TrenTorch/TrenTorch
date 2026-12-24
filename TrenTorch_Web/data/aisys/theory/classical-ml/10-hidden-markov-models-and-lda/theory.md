# Hidden Markov Models and LDA

Some data comes in order. A sensor reading depends on the machine's state. A word depends on its topic. Sequence and topic models add hidden variables that explain what we see. A hidden Markov model (HMM) has hidden states that change over time. Latent Dirichlet allocation (LDA) has hidden topics for each document. This chapter covers the three core HMM computations and the LDA sampling and estimation steps.

## The HMM setup

An HMM has $K$ hidden states. It has three parts. The initial probabilities $\pi$ say where the sequence starts. The transition matrix $A$ gives $P(\text{next state} \mid \text{current state})$. The emission matrix $B$ gives $P(\text{observation} \mid \text{state})$. Each row of $A$ and $B$ sums to 1.

Take two states, with $\pi = [0.6, 0.4]$, $A = [[0.7, 0.3], [0.4, 0.6]]$ and $B = [[0.9, 0.1], [0.2, 0.8]]$. Here $B$ says state 0 usually emits symbol 0. The observation sequence will be $0, 1, 1$.

Three questions come up. What is the probability of the sequence? What is the most likely hidden path? What is the probability of each state at each time? Each has its own algorithm, and all three use the same tables.

_Practice:_ [HMM forward algorithm for sequence likelihood](problem:hmm-forward-likelihood)

## The forward algorithm

A sequence can come from many hidden paths. With $K$ states and $T$ steps there are $K^T$ paths, which is too many to check one by one. The forward algorithm keeps a running total for each state. Let $\alpha_t(i)$ be the probability of the first $t$ observations and state $i$ at time $t$. Then:

$$\alpha_{t}(j) = \Big(\sum_i \alpha_{t-1}(i)\, A_{ij}\Big)\, B_{j, o_t}$$

The total probability is the sum of the last column. Worked example, with the sequence $0, 1, 1$. Step 1 gives $\alpha_1 = \pi \odot B_{:,0} = [0.54, 0.08]$. Step 2 gives $\alpha_2 = [0.041, 0.168]$. Step 3 gives $\alpha_3 = [0.0096, 0.0905]$. The total is $0.1001$. A brute force sum over all 8 paths gives the same value.

In practice the probabilities shrink with each step, so code works in log space or rescales each step.

## Viterbi decoding

Viterbi finds the single most likely hidden path. It is the forward recursion with sums replaced by maximums, and it keeps back-pointers to recover the path. For the same sequence $0, 1, 1$, the best path is states $0, 1, 1$, with probability $0.0622$. Check it by hand: $0.6 \times 0.9 \times 0.3 \times 0.8 \times 0.6 \times 0.8 = 0.0622$.

Viterbi gives one coherent path, but it does not give a confidence for each step. The most likely state at a single time can differ from the state on the best whole path. For that you need posteriors.

_Practice:_ [Viterbi decoding for the most likely hidden path](problem:hmm-viterbi-path)

## Forward-backward posteriors

The smoothed posterior $P(\text{state}_t = i \mid \text{all observations})$ uses past and future observations. The forward pass gives the past part. A backward pass gives the future part, and the two are multiplied and normalized. For the sequence above, the posteriors are:

| Time | P(state 0) | P(state 1) |
| ---- | ---------- | ---------- |
| 0    | 0.791      | 0.209      |
| 1    | 0.127      | 0.873      |
| 2    | 0.096      | 0.904      |

The posterior at time 0 is less certain than at time 2. The later observations, which are 1s, point to state 1, and that evidence also reaches back through the transitions. Forward-backward is the E-step of Baum-Welch, the standard method for training an HMM without labeled states.

_Practice:_ [HMM state posteriors with forward-backward](problem:hmm-state-posteriors)

## Topics in documents: the LDA model

LDA assumes each document mixes several topics, and each topic is a distribution over words. Each word in a document is generated in two steps. First pick a topic from the document's mixture, then pick a word from that topic. The mixtures and topics have Dirichlet priors. The prior parameter $\alpha$ controls how many topics a document uses. The prior $\beta$ controls how many words a topic uses.

Training is hard because the topic of every word is hidden. Collapsed Gibbs sampling handles this. It removes the mixtures and topic distributions from the sampler, which leaves counts. For one word, the sampler computes a score for each topic:

$$P(z = k) \propto (n_{dk} + \alpha)\,\frac{n_{kw} + \beta}{n_k + V\beta}$$

Here $n_{dk}$ counts the document's words in topic $k$, $n_{kw}$ counts word $w$ in topic $k$, $n_k$ counts all words in topic $k$, and $V$ is the vocabulary size. The first factor prefers topics already in the document, and the second prefers topics that already use the word.

Worked example with $\alpha = 0.5$, $\beta = 0.1$, $V = 5$, $n_{d} = [3, 1]$, $n_{kw} = [4, 2]$ and $n_k = [10, 6]$. The scores are $1.367$ and $0.485$. Normalized, topic 0 gets $0.738$ and topic 1 gets $0.262$.

_Practice:_ [LDA collapsed Gibbs topic conditional](problem:lda-topic-conditional)

## Turning counts into estimates

After sampling, the counts become the two distributions that users need. The document mixture is $\theta_{dk} = (n_{dk} + \alpha) / (N_d + K\alpha)$. The topic word distribution is $\phi_{kw} = (n_{kw} + \beta) / (n_k + V\beta)$. Adding the prior keeps every entry above zero, so an unseen word in a topic does not make a whole document impossible.

Worked example. A document with topic counts $[3, 1]$ and $\alpha = 0.5$ gives $\theta = [0.7, 0.3]$, which sums to 1. Small $\alpha$ makes documents rely on a few topics. Small $\beta$ makes topics rely on a few words.

The topics can change with the random seed. Check them with their top words before you trust them. A topic made of stop words means the corpus needs better filtering.

_Practice:_ [LDA point estimates for topic mixtures and word distributions](problem:lda-topic-estimates)

## Common mistakes

- **Underflow in long sequences.** Raw forward probabilities shrink fast. Use log space or per-step scaling.
- **Comparing sequence likelihoods of different lengths.** Short sequences have higher probability. Normalize by length or compare on the same length.
- **Reading Viterbi output as confidence.** The best path gives no per-step uncertainty. Use posteriors for that.
- **Tuning LDA on training likelihood.** Use held-out perplexity or a coherence score on held-out documents.
- **Trusting one LDA run.** Topics change with the seed. Run several seeds and compare the top words.

## Check yourself

1. Why does the forward algorithm need $O(TK^2)$ work instead of $K^T$?
2. Viterbi and posterior decoding can disagree on one time step. Why?
3. In the Gibbs conditional, what does the $\alpha$ term reward, and what does the $\beta$ term reward?
4. With $\alpha = 0.5$ and topic counts $[2, 0]$, what is $\theta$?
5. Why does the $\alpha$ prior keep every entry above zero?
6. Why do you need a backward pass for posteriors but not for the likelihood?

<details class="answers">
<summary>Show answers</summary>

1. At each step, the forward algorithm reuses the totals of the previous step. That costs $K$ states times $K$ transitions per step, instead of enumerating every path.
2. Viterbi picks the best whole path, which may pass through a less likely state at that time. Posteriors give each time its own marginal probability.
3. The $\alpha$ term rewards topics already in the document. The $\beta$ term rewards topics that already contain the word.
4. $\theta = [(2 + 0.5) / (2 + 1), (0 + 0.5) / (2 + 1)] = [0.833, 0.167]$.
5. Adding the prior before normalizing gives every topic a positive share. Without it, a topic with zero count would get zero probability.
6. The likelihood only needs the forward totals, which already sum over all paths. A posterior for time $t$ also needs the observations after $t$, which the backward pass supplies.

</details>
