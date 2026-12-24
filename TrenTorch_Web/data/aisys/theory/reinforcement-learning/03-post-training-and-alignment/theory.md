# Post-Training and Alignment

## From next-token prediction to instructions

A pretrained model predicts the next token in raw text. It does not know that a user asked a question. **Supervised fine-tuning** (SFT) fixes this with prompt-and-response examples.

The loss is the same next-token cross-entropy. The difference is the **loss mask**. The loss is averaged only over response positions. Prompt positions are context the model is given, not something it should learn to produce.

Take 5 prompt tokens and 3 response tokens plus an end-of-sequence token. The mask is $[0, 0, 0, 0, 0, 1, 1, 1, 1]$. Only 4 of 9 tokens, or $4/9 \approx 0.44$, count toward the loss. A pretraining example of the same length would count all 9.

_Practice:_ [Supervised Fine-Tuning: Next-Token Loss, But Only on the Response Tokens](problem:rl-alignment-supervised-fine-tuning-response-loss-mask)

_Practice:_ [Instruction Datasets: Prompt/Response Pairs vs. Raw Next-Token Pretraining](problem:rl-alignment-instruction-vs-pretraining-datasets)

## Preference data and reward models

Writing one ideal answer per prompt is hard. Judging two answers is easier. A **preference pair** holds a prompt, a **chosen** response and a **rejected** response. Both responses must answer the same prompt, so the comparison means something.

A **reward model** turns one response into one scalar score. It is usually a language model with its output layer replaced by a single linear unit. It is trained with the **Bradley-Terry** loss:

$$\mathcal{L} = -\log \sigma(r_{\text{chosen}} - r_{\text{rejected}})$$

Here $\sigma$ is the sigmoid function. The loss reads the score gap as the probability that the chosen response wins. If the gap is 1.5, the loss is $-\log \sigma(1.5) \approx 0.201$. If the scores tie, the gap is 0 and the loss is $\log 2 \approx 0.693$. The loss falls as the gap grows.

_Practice:_ [Preference Datasets: Chosen vs. Rejected Response Pairs](problem:rl-alignment-preference-datasets-chosen-rejected)

_Practice:_ [Reward Modeling: Training a Model to Score a Response Instead of Generate One](problem:rl-alignment-reward-modeling-bradley-terry)

## RLHF with PPO and its cost

**RLHF** (reinforcement learning from human feedback) chains these steps: SFT, a reward model, then **PPO** (proximal policy optimization) against that reward model.

PPO limits how far one update can move the policy. Let $\rho$ be the ratio of new to old action probability. The clipped objective for a positive advantage $A$ is:

$$\min\big(\rho A,\ \operatorname{clip}(\rho, 1-\varepsilon, 1+\varepsilon)\, A\big)$$

Take $\rho = 1.5$, $A = 2$, and $\varepsilon = 0.2$. The unclipped value is $3.0$. The clipped ratio is $1.2$, so the clipped value is $2.4$. The objective takes the smaller value, $2.4$. Pushing the ratio past $1.2$ earns no extra credit.

PPO is costly. The site's pipeline note counts four full models in memory during PPO: the policy, a frozen reference copy, the reward model and a value model. SFT and reward-model training need one model each. This cost is the reason for the cheaper methods below.

_Practice:_ [Note: PPO, Clipped Policy Updates for Stable RL Fine-Tuning](problem:rl-alignment-ppo-clipped-surrogate-objective)

_Practice:_ [Note: RLHF, the Full Pretrain to SFT to Reward Model to PPO Pipeline](problem:rl-alignment-rlhf-pipeline-memory-cost)

## Cheaper alternatives: DPO, GRPO and rejection sampling

**DPO** (direct preference optimization) skips the reward model and the RL loop. It writes the preference loss directly in terms of log-probabilities of the policy and a frozen reference model. With $\beta = 0.1$, a chosen response whose log-ratio rose by 2.0 and a rejected one whose log-ratio fell by 1.0 give a margin of $0.1 \times (2.0 + 1.0) = 0.3$. The loss is $-\log \sigma(0.3) \approx 0.554$.

**GRPO** (group relative policy optimization) removes the value model. It samples a group of responses to one prompt. Each response's advantage is its reward minus the group mean, divided by the group standard deviation. With rewards $[1, 0, 0, 1]$, the mean is $0.5$ and the standard deviation is $0.5$. The advantages are $[1, -1, -1, 1]$.

**Rejection sampling fine-tuning** keeps only the best $k$ sampled responses for each prompt. It then runs ordinary SFT on those survivors. It has no RL step. Its limit is that it can only reinforce answers the base model already produces.

_Practice:_ [DPO: Optimizing the Preference Directly, No Separate Reward Model or RL Loop](problem:rl-alignment-dpo-direct-preference-optimization)

_Practice:_ [Note: GRPO, Group-Relative Advantage Without a Value Network](problem:rl-alignment-grpo-group-relative-advantage)

_Practice:_ [Rejection Sampling: Keep Only the Best of Several Sampled Responses](problem:rl-alignment-rejection-sampling-finetuning)

## Best-of-N at inference time

Best-of-N needs no training. Sample $N$ responses, score each with the reward model, and return the highest scoring one. The gain grows with $N$ but flattens out. For intuition, use a pool of quality scores uniform on $[0, 1]$. The expected best of $N$ draws is $N/(N+1)$:

| N   | Expected best | Gain  |
| --- | ------------- | ----- |
| 1   | 0.500         | -     |
| 2   | 0.667         | 0.167 |
| 4   | 0.800         | 0.133 |
| 8   | 0.889         | 0.089 |
| 16  | 0.941         | 0.052 |

Doubling $N$ helps less each time.

_Practice:_ [Best-of-N: Sampling N Responses and Picking the Reward Model's Favorite](problem:rl-alignment-best-of-n-sampling)

## Reward hacking, alignment tax and AI feedback

A reward model is a proxy trained on finite human labels. Optimizing hard against it can make it diverge from what people want. This is **reward hacking**, a form of Goodhart's law: when a measure becomes a target, it stops being a good measure. Common exploits are long answers and agreeing with the user regardless of truth.

The **reward hacking gap** is the true reward of the best candidate minus the true reward of the candidate the proxy picked. It is never negative, and it is zero only when the proxy ranks the true best candidate first.

Capability can also drop. The **alignment tax** is the average benchmark score lost by the aligned model compared with the base model. If the base scores $[70, 60]$ and the aligned scores $[68, 61]$, the per-benchmark drops are $[2, -1]$ and the tax is $0.5$. A tax of zero can hide gains and losses that cancel.

**Constitutional AI** replaces some human labels with model critiques. The model checks its own response against each written principle. Each check runs on the latest revised text.

_Practice:_ [Reward Hacking: When Optimizing the Reward Stops Meaning What You Wanted](problem:rl-alignment-reward-hacking-goodharts-law)

_Practice:_ [Note: Alignment Tax, the Capability Cost of Aligning a Model](problem:rl-alignment-alignment-tax)

_Practice:_ [Note: Constitutional AI, Model-Written Critiques Instead of Human Labels](problem:rl-alignment-constitutional-ai-critique-revise)

## Parameter-efficient fine-tuning

Full fine-tuning updates every weight. **LoRA** freezes the base weights and trains two small matrices per layer, with rank $r$. A layer of size $4096 \times 4096$ has $16{,}777{,}216$ weights. A rank-8 LoRA adds $8 \times (4096 + 4096) = 65{,}536$ trainable weights, about 0.39 percent.

**QLoRA** stores the frozen base weights in low precision. It dequantizes them only for the matrix multiply. The LoRA matrices stay in full precision. A simple int8 scheme uses one scale per matrix. For $W = [0.5, -1.0, 0.25]$ the scale is $1/127 \approx 0.00787$. The stored values are $[64, -127, 32]$, which reconstruct to $[0.504, -1.0, 0.252]$. The rounding error is small but not zero.

**Prefix tuning** and **prompt tuning** add trainable vectors without touching weights. Prefix tuning adds keys and values in every layer. With $L = 32$ layers, prefix length $p = 20$, and width $d = 4096$, it trains $2Lpd = 5{,}242{,}880$ values. Prompt tuning adds embeddings only at the input and trains $pd = 81{,}920$.

_Practice:_ [QLoRA: LoRA on Top of a Quantized Base Model](problem:rl-alignment-qlora-quantized-lora)

_Practice:_ [Note: Adapter Methods, Prefix Tuning and Prompt Tuning, Other Parameter-Efficient Approaches](problem:rl-alignment-adapter-methods-prefix-prompt-tuning)

## Common mistakes

- **Computing the SFT loss over the prompt.** Mask the prompt positions, or the model is graded on text it was given.
- **Comparing responses to different prompts.** A preference pair needs one shared prompt. Check the shared prefix.
- **Using the reward score as a probability.** Only differences between two scores feed the Bradley-Terry loss.
- **Ignoring the clip fraction.** If many ratios hit the clip range, each update is too large. Log the fraction of clipped ratios during training.
- **Trusting the proxy reward for model selection.** Compare against independent human judgments, or the reward hacking gap goes unnoticed.

## Check yourself

1. A prompt has 6 tokens and the response has 4 tokens plus one end token. What fraction of tokens is supervised?
2. The reward gap is $r_c - r_r = 0$. What is the Bradley-Terry loss?
3. With rewards $[1, 0, 0, 1]$ in GRPO, why do the advantages sum to zero?
4. Why does a larger rank $r$ in LoRA cost more trainable weights?
5. Prefix tuning and prompt tuning both train vectors. Why does prefix tuning scale with depth but prompt tuning does not?

<details class="answers">
<summary>Show answers</summary>

1. $5 / 11 \approx 0.45$, since 5 of 11 tokens are response tokens.
2. $-\log \sigma(0) = \log 2 \approx 0.693$.
3. The advantage is each reward minus the group mean. Those deviations always sum to zero within a group.
4. LoRA trains $r(d_{\text{in}} + d_{\text{out}})$ weights, so the count grows linearly with $r$.
5. Prefix tuning adds its vectors to every layer, so it trains $L$ sets. Prompt tuning adds vectors only at the input, one set in total.

</details>
