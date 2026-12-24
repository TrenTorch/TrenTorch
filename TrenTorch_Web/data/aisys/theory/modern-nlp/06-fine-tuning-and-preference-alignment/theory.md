# Fine-tuning and Preference Alignment

## Adapting a frozen layer with LoRA

Fine-tuning a large model means changing its weights for a new task. Updating every weight is expensive, and Adam stores two extra numbers per trained parameter. **LoRA** (low-rank adaptation) freezes the original weight $W$ and trains only a small correction. The layer computes $\text{output} = xW^\top + \frac{\alpha}{r}\, x A^\top B^\top$. Here $A$ has shape $r \times d_{\text{in}}$ and $B$ has shape $d_{\text{out}} \times r$, with rank $r$ much smaller than the layer.

Take a $4096 \times 4096$ layer with rank $r = 8$. A full fine-tune trains $16{,}777{,}216$ parameters. LoRA trains $r(d_{\text{in}} + d_{\text{out}}) = 65{,}536$, which is 256 times fewer. With Adam's 8 bytes of state per parameter, the full layer needs about 134 MB of optimizer state, and LoRA needs 512 KB. The frozen weight needs no state at all. LoRA stops paying off only when the rank grows past $d_{\text{in}} d_{\text{out}} / (d_{\text{in}} + d_{\text{out}})$, which is 2048 here.

_Practice:_ [LoRA: Low-Rank Adapter Matrices](problem:rl-alignment-lora-low-rank-adapters)

_Practice:_ [Compare: Full Fine-Tune vs. LoRA](problem:rl-alignment-full-finetune-vs-lora-comparison)

## KL divergence as a loss term

**KL divergence** $\text{KL}(p \parallel q)$ measures how poorly $q$ approximates $p$. It appears in two training setups. In **distillation**, a small student is trained to match a large teacher. The loss is $\text{KL}(\text{teacher} \parallel \text{student})$. In RLHF, a **KL penalty** keeps the policy close to its starting reference model, as $\beta\,\text{KL}(\pi \parallel \pi_{\text{ref}})$.

Worked example: teacher $(0.7, 0.2, 0.1)$, student $(0.5, 0.3, 0.2)$. The KL is $\sum p \ln(p/q) = 0.0851$. It is zero only when the two distributions match.

_Practice:_ [KL Divergence (Distillation, and the RLHF KL Penalty Term)](problem:rl-alignment-kl-divergence-distillation-rlhf-penalty)

## Learning from supervised examples

In supervised fine-tuning, each example is a prompt followed by a good response. The loss should count only the response tokens. Prompt tokens would teach the model to copy the question, and padding carries no information. Take the tokens $[p_1, p_2, r_1, r_2, r_3]$. The targets $r_1$, $r_2$ and $r_3$ are the only ones that count. The mask applies to the shifted targets, because the logits at position $t-1$ predict token $t$. The loss is the sum over masked targets divided by the count of 3.

_Practice:_ [SFT Loss Masking](problem:lm-sft-loss-mask)

## Preference pairs and the reward model

People compare two responses more reliably than they score one. Each training pair has a chosen response and a rejected one. The Bradley-Terry model says the chosen response wins with probability $\sigma(r_c - r_r)$. Take the reward difference $d = 1$. Then $\sigma(1) = 0.7311$, and the loss is $-\ln 0.7311 = 0.3133$. The gradient with respect to $d$ is $-\sigma(-d) = -0.2689$. A pair the model already ranks correctly with a large gap barely changes it.

**DPO** skips the reward model. Its implicit reward is $\beta \ln(\pi / \pi_{\text{ref}})$, and the loss is $-\ln\sigma\big(\beta[\Delta_c - \Delta_r]\big)$, where each $\Delta$ is the policy's log-ratio to the reference for one response. Take $\beta = 0.1$ and a log-ratio difference of 1.5. Then $\sigma(0.15) = 0.5374$ and the loss is 0.6210.

_Practice:_ [Reward Modeling](problem:lm-reward-model-loss)

_Practice:_ [Direct Preference Optimization (DPO)](problem:lm-dpo-loss)

## Variants and the KL penalty during RL

**IPO** replaces DPO's logistic loss with a squared error toward a fixed margin, $(h - 1/(2\tau))^2$. With $h = 1.5$ and $\tau = 0.5$, the loss is $(1.5 - 1)^2 = 0.25$. Once the margin reaches its target, the loss stops pushing, so the policy does not overfit. **SimPO** drops the reference model and uses average log-probability per token, so long responses are not favored. It also demands a margin $\gamma$. If the two average log-probabilities are equal and $\gamma = 0.5$, the loss is $-\ln\sigma(-0.5) = 0.9741$.

During RL, the reward model scores only the last token, and the KL penalty is spread across every token. Take $\beta = 0.1$, with log-probabilities $-1.0$ for the policy and $-1.5$ for the reference at each token. Each step gets $-\beta(-1.0 + 1.5) = -0.05$. The last token adds the reward model's score of 2.0, so the per-token rewards are $(-0.05, -0.05, 1.95)$.

_Practice:_ [Preference Loss Variants: IPO & SimPO](problem:lm-preference-loss-variants)

_Practice:_ [KL-Penalized Rewards](problem:lm-kl-penalized-rewards)

## Policy gradients and group advantages

A **policy gradient** raises the log-probability of actions with good outcomes and lowers it for bad ones. The return at each step is the discounted sum of later rewards. Take rewards $(1, 0, 2)$, discount $\gamma = 0.5$, and an episode that ends at step 2. Working backward gives returns $(1.5, 1.0, 2.0)$. Raw returns are noisy, so **generalized advantage estimation** blends several look-ahead lengths with a parameter $\lambda$. $\lambda = 0$ gives a one-step estimate, and $\lambda = 1$ gives the full Monte-Carlo return minus the baseline.

**GRPO** removes the value network. It samples a group of responses to one prompt and uses the group mean and standard deviation as the baseline. Take rewards $(1, 0, 0, 1)$. The mean is 0.5 and the population standard deviation is 0.5, so the advantages are $(1, -1, -1, 1)$. If every response gets the same reward, the advantages are all zero and that prompt teaches nothing.

_Practice:_ [Policy Gradient Loss](problem:rl-alignment-policy-gradient-loss)

_Practice:_ [Generalized Advantage Estimation](problem:rl-alignment-generalized-advantage-estimation)

_Practice:_ [GRPO Advantages & Clipped Loss](problem:lm-group-relative-advantages)

## Common mistakes

- **Counting prompt tokens in the SFT loss.** The model then learns to copy questions. Mask the prompt and padding, and shift the mask onto the targets.
- **Using the raw sum of log-probabilities for length-varying responses.** Normalize per token or per sequence, and state which one you use.
- **Reading LoRA's rank as a size limit.** A rank above $d_{\text{in}} d_{\text{out}} / (d_{\text{in}} + d_{\text{out}})$ costs more parameters than the full layer.
- **Dropping the reference log-probabilities in DPO.** The implicit reward is defined relative to the reference, so without them the loss is undefined.
- **Scoring groups with zero variance.** Identical rewards give zero advantages, so skip such prompts instead of dividing by a tiny standard deviation.
- **Confusing the two KL directions.** Distillation uses $\text{KL}(\text{teacher} \parallel \text{student})$, and the RLHF penalty uses $\text{KL}(\pi \parallel \pi_{\text{ref}})$.

## Check yourself

1. Why does LoRA need no optimizer state for the frozen $W$?
2. Why is $\text{KL}(\text{teacher} \parallel \text{student})$ zero only when the two match?
3. In the SFT example, why does the mask apply to targets and not to inputs?
4. With $\beta = 0.1$ and a log-ratio difference of 1.5, why is the DPO loss 0.6210?
5. Why does the RLHF reward give the KL penalty at every token but the reward model only at the last?
6. For GRPO rewards $(1, 0, 0, 1)$, why are the advantages $\pm 1$?

<details class="answers">
<summary>Show answers</summary>

1. Adam keeps state only for parameters it updates. $W$ is frozen, so it has no gradient and no state.
2. KL is a sum of $p \ln(p/q)$ terms, and it is zero only when $p = q$ everywhere.
3. The logits at position $t-1$ predict the token at $t$, so the mask must line up with the targets.
4. $\sigma(0.1 \times 1.5) = \sigma(0.15) = 0.5374$, and $-\ln 0.5374 = 0.6210$.
5. The KL term is a per-token cost. The reward model scores the whole response once, so its score goes on the final token.
6. The mean is 0.5 and the standard deviation is 0.5, so each advantage is $(r - 0.5)/0.5$, which gives $+1$ or $-1$.

</details>
