# Returns, Bandits and Exploration

## Why rewards are discounted

An agent acts in an environment and gets a reward after each step. The **return** is the total reward from some step onward. Rewards that arrive later usually count less than rewards that arrive now. To model this, each future reward is multiplied by a **discount factor** $\gamma$, a number between 0 and 1:

$$G_t = R_{t+1} + \gamma R_{t+2} + \gamma^2 R_{t+3} + \cdots$$

Take rewards 10, 5, 3 with $\gamma = 0.9$. The return is:

$$G = 10 + 0.9 \times 5 + 0.9^2 \times 3 = 10 + 4.5 + 2.43 = 16.93$$

A $\gamma$ near 0 makes the agent short-sighted. A $\gamma$ near 1 makes it care about the long run. The discount also keeps the sum finite in long episodes, because $\gamma^k$ shrinks as $k$ grows. For example, $0.99^{100} \approx 0.366$. A reward 100 steps away still counts, but with much less weight.

_Practice:_ [Compute Discounted Return](problem:rl-compute-discounted-return)

## Averages without storing every sample

Agents need the average reward of each action. You could store every reward and divide by the count. That needs memory that grows with time. A better way is the **incremental mean**. Keep only the current estimate $Q$ and the count $n$:

$$Q_{n+1} = Q_n + \frac{1}{n+1}\left(R_{n+1} - Q_n\right)$$

The term $R_{n+1} - Q_n$ is the **error**: how far the new reward is from the old estimate. The step size $\frac{1}{n+1}$ makes each new sample count less as more samples arrive.

Start with 10, 15 and 5 (mean 10). A new reward of 20 gives $10 + \frac{1}{4}(20 - 10) = 12.5$. This equals $(10 + 15 + 5 + 20) / 4 = 12.5$.

```python
def update_incremental_mean(estimate, count, reward):
    count += 1
    estimate = estimate + (reward - estimate) / count
    return estimate, count

q, n = 0.0, 0
for r in [10, 15, 5, 20]:
    q, n = update_incremental_mean(q, n, r)
print(q)  # 12.5
```

_Practice:_ [Incremental Mean for Online Reward Estimation](problem:rl-incremental-mean-estimation)

_Practice:_ [Incremental action-value update](problem:k-armed-bandits-incremental-value-update)

## The bandit problem

A **multi-armed bandit** has $k$ actions, called arms. Pulling an arm gives a random reward. The agent does not know the true average of each arm. It must learn while it plays. Each choice faces a trade-off:

- **Exploit**: pick the arm with the highest estimate.
- **Explore**: pick another arm to learn whether its estimate is wrong.

The simplest rule is **epsilon-greedy**. With probability $\varepsilon$ pick a random arm. Otherwise pick the arm with the highest estimate. With 10 arms and $\varepsilon = 0.1$, the greedy arm is chosen with probability $0.1/10 + 0.9 = 0.91$. Each other arm is chosen with probability $0.01$. The random choice can also land on the greedy arm, so the greedy arm gets more than $1 - \varepsilon$.

_Practice:_ [Epsilon-Greedy Action Selection for n-Armed Bandit](problem:rl-epsilon-greedy-exploration)

_Practice:_ [Epsilon-greedy action selection](problem:k-armed-bandits-epsilon-greedy-action)

## Optimism with UCB

Epsilon-greedy explores blindly. **Upper Confidence Bound** (UCB) explores where the uncertainty is largest. Each arm gets a score:

$$\text{UCB}(a) = Q(a) + c\sqrt{\frac{\ln t}{N(a)}}$$

Here $Q(a)$ is the estimate, $N(a)$ is the number of pulls, $t$ is the current time step, and $c$ is a constant. The square-root term is a bonus. It is large for arms with few pulls and shrinks each time an arm is pulled.

Take $t = 1000$ and $c = 1$. Arm A has $Q = 4.5$ and $N = 10$. Arm B has $Q = 5$ and $N = 100$. Then:

$$\text{UCB}(A) = 4.5 + \sqrt{\frac{\ln 1000}{10}} \approx 5.33, \qquad \text{UCB}(B) = 5 + \sqrt{\frac{\ln 1000}{100}} \approx 5.26$$

Arm A has the lower estimate of the two, but it has been tried less. Its bonus wins, so UCB picks A.

_Practice:_ [Upper Confidence Bound (UCB) Action Selection](problem:rl-ucb-action-selection)

## Choosing by softmax

Softmax exploration does not pick the top arm or a random arm. It turns estimates into probabilities:

$$P(a) = \frac{\exp(Q(a)/\tau)}{\sum_b \exp(Q(b)/\tau)}$$

The **temperature** $\tau$ controls how spread out the probabilities are. A large $\tau$ gives nearly equal chances. A small $\tau$ puts almost all weight on the best arm.

Take estimates $[1, 2, 3]$. With $\tau = 1$ the probabilities are $[0.090, 0.245, 0.665]$. With $\tau = 0.5$ they are $[0.016, 0.117, 0.867]$. Halving the temperature moves weight toward the best arm.

_Practice:_ [Softmax (Boltzmann) exploration](problem:k-armed-bandits-softmax-exploration)

## Testing algorithms fairly

One run of a bandit algorithm is noisy. Luck can make one method look better. A **testbed** fixes this. It creates many random bandits, runs each algorithm on all of them, and averages the results. The true arm values are drawn from a normal distribution with mean 0 and variance 1. Each pull returns a reward drawn around the true value.

Two numbers are common. **Regret** is the total gap between the best arm's true value and the value of each arm you pulled. The **optimal-action rate** is how often you pulled the best arm. Both should be averaged over many instances.

_Practice:_ [Build a Multi-Armed Bandit Testbed](problem:rl-bandit-testbed)

## Planning when the model is known

So far the agent learned from samples. When the rules are known, you can compute values directly. A **Markov Decision Process** (MDP) has states, actions, transition probabilities and rewards. The **value** of a state is the best discounted return reachable from it.

**Value iteration** repeats one update until the values stop changing:

$$V_{k+1}(s) = \max_a \sum_{s'} P(s' \mid s, a)\left[R(s, a, s') + \gamma V_k(s')\right]$$

Take two states. From $s_0$ the only move goes to $s_1$ with reward 0. From $s_1$ the only move stays in $s_1$ with reward 1. Start with both values at 0 and use $\gamma = 0.9$:

| Iteration | $V(s_0)$ | $V(s_1)$ |
| --------- | -------- | -------- |
| 0         | 0        | 0        |
| 1         | 0        | 1        |
| 2         | 0.9      | 1.9      |
| 3         | 1.71     | 2.71     |

The values converge to $V(s_1) = 1/(1 - 0.9) = 10$ and $V(s_0) = 9$. The method works only when the state space is small enough to list. Later methods learn values from samples instead.

_Practice:_ [Value Iteration on a Small Markov Decision Process](problem:rl-alignment-value-iteration-mdp)

_Practice:_ [Evaluate Expected Value in a Markov Decision Process](problem:rl-expected-value-mdp)

## Common mistakes

- **Using $1/n$ forever on a changing problem.** The estimate stops following the arms when they drift. Use a constant step size $\alpha$ instead.
- **Dividing by $N(a) = 0$ in UCB.** An arm never tried has an unbounded bonus. Pull each arm once first.
- **Thinking epsilon-greedy picks the best arm with probability $1 - \varepsilon$.** The random branch can also pick it, so the real probability is $\varepsilon / k + 1 - \varepsilon$.
- **Computing $e^{Q/\tau}$ directly with large values.** It overflows. Subtract the maximum $Q$ before exponentiating. The probabilities do not change.
- **Judging an algorithm from one run.** Bandit rewards are random. Average over many instances with a testbed.

## Check yourself

1. Rewards are 2, 2, 2 and $\gamma = 0.5$. What is the return from the first step?
2. The estimate after 3 samples is 4. A new reward of 8 arrives. What is the new estimate?
3. Ten arms, $\varepsilon = 0.2$. What is the probability of pulling the greedy arm?
4. Why must UCB try an arm with $N(a) = 0$ before using the formula?
5. What does softmax do as $\tau$ approaches 0?

<details class="answers">
<summary>Show answers</summary>

1. $2 + 0.5 \times 2 + 0.25 \times 2 = 3.5$.
2. $4 + \frac{1}{4}(8 - 4) = 5$. Check: $(4 \times 3 + 8) / 4 = 5$.
3. $0.2 / 10 + 0.8 = 0.82$.
4. The count is in the denominator, so the formula divides by zero. The bonus for an untried arm is treated as infinite, so each arm is tried once first.
5. It puts almost all probability on the arm with the highest estimate, so it becomes greedy.

</details>
