# Monte Carlo and Temporal-Difference Learning

## Learning from complete episodes

Value iteration needs the full model: every transition probability and reward. Often you do not have it. **Monte Carlo** (MC) methods skip the model. They run complete episodes and average what happened afterwards.

For each state $s$, the return $G_t$ after a visit is the discounted reward that followed it. **First-visit MC** averages only the return from the first time $s$ appears in each episode. **Every-visit MC** averages the return from every appearance.

Take $\gamma = 0.5$ and two episodes. Episode 1 visits $A$, then $B$, then $C$, with rewards 1, 0, 2 collected when leaving each state. Episode 2 visits $A$, $B$, $A$, with rewards 0, 1, 4. The returns from $A$ are:

- Episode 1, first visit to $A$: $1 + 0.5 \times 0 + 0.25 \times 2 = 1.5$
- Episode 2, first visit to $A$: $0 + 0.5 \times 1 + 0.25 \times 4 = 1.5$
- Episode 2, second visit to $A$: $4$

First-visit gives $V(A) = (1.5 + 1.5) / 2 = 1.5$. Every-visit gives $V(A) = (1.5 + 1.5 + 4) / 3 \approx 2.33$. Both estimates converge to the true value as episodes grow. They differ in bias and variance.

_Practice:_ [First-Visit Monte Carlo Prediction](problem:rl-first-visit-mc-prediction)

_Practice:_ [Every-Visit Monte Carlo Prediction](problem:rl-every-visit-mc-prediction)

_Practice:_ [First-visit Monte Carlo policy evaluation](problem:monte-carlo-and-td-first-visit-monte-carlo-evaluation)

## Reusing data from another policy

On-policy methods learn about the policy that generated the data. **Off-policy** methods learn about a different target policy $\pi$ from data made by a behavior policy $\beta$. **Importance sampling** fixes the mismatch by weighting each return:

$$W = \prod_t \frac{\pi(A_t \mid S_t)}{\beta(A_t \mid S_t)}$$

Suppose $\pi$ always picks the greedy action, and $\beta$ picks uniformly between 2 actions. Each greedy step has weight $1 / 0.5 = 2$. Two greedy steps give $W = 4$. Take one episode with $W = 4$ and return $G = 3$, and one episode where $\beta$ took the other action, so $W = 0$.

- **Ordinary importance sampling** averages $W G$: $(4 \times 3 + 0) / 2 = 6$.
- **Weighted importance sampling** divides by the sum of weights: $(4 \times 3) / (4 + 0) = 3$.

The ordinary estimate is unbiased but can have very high variance when $W$ is large. The weighted estimate is biased in small samples, but it stays on the scale of real returns.

_Practice:_ [Off-Policy Monte Carlo with Importance Sampling](problem:rl-offpolicy-mc-importance-sampling)

_Practice:_ [Weighted Importance Sampling](problem:rl-weighted-importance-sampling)

## Monte Carlo control

Prediction estimates values for one policy. **Control** improves the policy. Each cycle alternates between two steps. Evaluate the action values $Q(s, a)$ from episodes. Then make the policy greedy with respect to them.

A greedy policy never tries actions it has not learned about. Two standard fixes exist.

- **Exploring starts** begin each episode from a random state-action pair. Every pair gets visits, so no random noise is needed in the policy.
- **Epsilon-soft policies** give every action at least $\varepsilon / |A|$ probability. With $\varepsilon = 0.2$ and 4 actions, the greedy action has probability $0.8 + 0.05 = 0.85$. Each other action has probability $0.05$. The probabilities sum to 1.

Exploring starts need the ability to reset to any state-action pair. Epsilon-soft works in any environment, but the best policy it can learn is the best $\varepsilon$-soft policy, not the best policy overall.

_Practice:_ [Epsilon-Soft On-Policy Monte Carlo Control](problem:rl-epsilon-soft-mc-control)

_Practice:_ [Monte Carlo with Exploring Starts](problem:rl-mc-exploring-starts)

_Practice:_ [Monte Carlo Control Simulation](problem:rl-monte-carlo-control-sim)

## Bootstrapping with TD(0)

Monte Carlo waits for the episode to end. **Temporal-difference** (TD) learning updates after every step. It uses the current estimate of the next state in place of the rest of the return. This is called **bootstrapping**.

$$V(s) \leftarrow V(s) + \alpha\left[r + \gamma V(s') - V(s)\right]$$

The bracket is the **TD error** $\delta$. It measures the surprise: the new one-step target minus the old estimate.

Take $V(s) = 0$, $V(s') = 0.5$, $r = 1$, $\gamma = 0.9$, and $\alpha = 0.1$. The target is $1 + 0.9 \times 0.5 = 1.45$. The error is $\delta = 1.45$. The new value is $0 + 0.1 \times 1.45 = 0.145$. The estimate moved a tenth of the way toward the target.

TD learns online. It needs no model, and it does not wait for the episode to end. A large step size $\alpha$ learns fast but can be unstable. A small one is slow but steady.

_Practice:_ [TD(0) Prediction](problem:rl-td-prediction)

_Practice:_ [TD(0) value update](problem:monte-carlo-and-td-td0-update)

_Practice:_ [TD Convergence Analysis](problem:rl-td-convergence-analysis)

## Control with TD targets

TD control learns action values $Q(s, a)$. The methods differ in the target they use for the next step.

- **SARSA** uses the action $a'$ the agent actually takes next. It is on-policy.
- **Q-learning** uses $\max_{a'} Q(s', a')$. It is off-policy and learns the greedy policy while exploring.
- **Expected SARSA** uses the average of $Q(s', \cdot)$ under the policy.
- **Double Q-learning** keeps two tables. One picks the action and the other scores it. This reduces the upward bias that a max over noisy estimates creates.

Take $Q(s', \cdot) = [1.0, 0.2]$, $\varepsilon = 0.5$, reward 0, and $\gamma = 0.9$. The greedy action has probability $0.25 + 0.5 = 0.75$ and the other has probability $0.25$.

- Q-learning target: $0.9 \times 1.0 = 0.9$.
- SARSA target: $0.9$ with probability 0.75, or $0.9 \times 0.2 = 0.18$ with probability 0.25.
- Expected SARSA target: $0.9 \times (0.75 \times 1.0 + 0.25 \times 0.2) = 0.9 \times 0.8 = 0.72$.

SARSA and Expected SARSA see the risk of exploration in their targets. Q-learning ignores it. This is why SARSA takes safer paths while it is still exploring.

_Practice:_ [SARSA (State-Action-Reward-State-Action)](problem:rl-sarsa-control)

_Practice:_ [Q-Learning (Off-Policy TD Control)](problem:rl-q-learning)

_Practice:_ [Tabular Q-Learning](problem:rl-alignment-tabular-q-learning)

_Practice:_ [Expected SARSA](problem:rl-expected-sarsa)

_Practice:_ [Double Q-Learning](problem:rl-double-q-learning)

## Replay and actor-critic

Consecutive transitions from one episode are strongly correlated. **Experience replay** stores transitions in a buffer and trains on random samples from it. This breaks the correlation and lets each transition be reused.

**Prioritized experience replay** samples transitions with probability proportional to $|\delta|^{\alpha}$. Take TD errors $[0.1, 1.0, 0.5]$ and $\alpha = 0.6$. The weights are $[0.1^{0.6}, 1.0^{0.6}, 0.5^{0.6}] = [0.2512, 1, 0.6598]$. Normalized, they are $[0.1314, 0.5233, 0.3453]$. Uniform sampling would give $1/3$ each. Sampling that is not uniform needs importance-sampling weights to correct the bias.

**Actor-critic** combines a policy (the actor) with a value estimate (the critic). The critic gives an advantage $A = r + \gamma V(s') - V(s)$ instead of the full return. Take $r = 1$, $\gamma = 0.9$, $V(s) = 0.5$, and $V(s') = 0.6$. Then $A = 1 + 0.54 - 0.5 = 1.04$. The actor is pushed toward actions with positive advantage, and the advantage has much lower variance than the raw return.

_Practice:_ [Prioritized Experience Replay](problem:rl-prioritized-experience-replay)

_Practice:_ [Experience Replay Buffer](problem:rl-experience-replay-buffer)

_Practice:_ [Actor-Critic Fundamentals](problem:rl-actor-critic-basics)

## Common mistakes

- **Counting every visit when the method is first-visit.** Keep only the first index of each state in an episode.
- **Multiplying only one importance ratio.** $W_t$ is the product over all remaining steps of the episode, not one step.
- **Bootstrapping past a terminal state.** When `done` is true, the target is just $r$. Adding $\gamma V(s')$ is wrong.
- **Using the max in SARSA.** SARSA uses the action actually chosen next. Only Q-learning takes the max.
- **Ignoring the bias from prioritized sampling.** Non-uniform sampling needs importance-sampling weights, or the estimate drifts.

## Check yourself

1. With $\gamma = 0.5$, rewards 1, 0, 2 are collected from state $A$, then $B$, then $C$. What is the return from $A$?
2. $V(s) = 0$, $V(s') = 2$, $r = 0$, $\gamma = 0.9$, $\alpha = 0.5$. What is the new $V(s)$?
3. An episode has $W = 4$ and $G = 3$. Another has $W = 0$. What does weighted importance sampling estimate?
4. Why does SARSA choose a safer path than Q-learning while it is still exploring?
5. Why does prioritized replay need importance-sampling weights?

<details class="answers">
<summary>Show answers</summary>

1. $1 + 0.5 \times 0 + 0.25 \times 2 = 1.5$.
2. Target $= 0 + 0.9 \times 2 = 1.8$. New value $= 0 + 0.5 \times 1.8 = 0.9$.
3. $(4 \times 3 + 0) / (4 + 0) = 3$.
4. SARSA's target uses the action it actually takes, which can be a random exploratory move. Q-learning's target always uses the best action, so it ignores that risk.
5. Sampling transitions in proportion to their error means some transitions are seen more often than others. Without a correction, the learned values are biased toward those transitions.

</details>
