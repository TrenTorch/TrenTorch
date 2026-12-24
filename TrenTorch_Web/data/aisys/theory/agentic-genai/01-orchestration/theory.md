# Agent Orchestration

An agent is a language model inside a control loop. The model proposes a step. The orchestrator checks it, runs it, feeds back the result, and decides when to stop. Its bugs are ordinary: loops that never end, retries that repeat payments.

## The loop and its stop rules

ReAct (Reason and Act) is the basic pattern. Each turn has a **thought** (the plan), an **action** (a tool call, or `finish`), and an **observation** (what the tool returned). The observation goes into the next turn.

A loop needs hard limits, because a model can get stuck. Use a **step budget** and a **time budget**. Check every rule on every step, in a fixed order: `finish` first, then the step budget, then the clock. The first rule that fires gives the reason.

Worked example. The budget is 4 steps and 60 seconds. The log holds `(elapsed_seconds, action)` pairs: `(10, search)`, `(25, read)`, `(40, search)`, `(70, read)`. At step 4 both limits are passed, since 70 is above 60. The step rule comes first, so the result is `(4, "STEP_BUDGET")`.

```python
def find_loop_stop(steps, max_steps, max_seconds):
    for number, (elapsed, action) in enumerate(steps, start=1):
        if action == "finish":
            return number, "FINISHED"
        if number >= max_steps:
            return number, "STEP_BUDGET"
        if elapsed >= max_seconds:
            return number, "TIME_BUDGET"
    return None
```

_Practice:_ [A Minimal ReAct Loop](problem:agentic-loop-minimal-react)

_Practice:_ [Stop an Agent Loop With a Step and Time Budget](problem:agentic-loop-stop-step-time-budget)

## Breaking stuck loops

Agents get stuck in two ways: failing again and again, or repeating a call that looks fine.

Count **consecutive failures**. An observation is a failure if it contains a failure keyword. A success resets the count. With the keyword `error` and a threshold of 3, the observations `error, ok, error, error, error` give counts 1, 0, 1, 2, 3. The run is abandoned at step 5. Only an unbroken run counts, because a run that fails now and then is still progressing.

Watch for **repeated actions** with a sliding window. Keep the last `window` actions and count how many equal the newest one. With window 3 and threshold 2, the actions `search, search, read, search` trip at step 2.

_Practice:_ [Self-Reflection: Critique the Last Step Before Continuing](problem:agentic-loop-self-reflection-abandon)

_Practice:_ [Detect a Repeating Action and Break the Loop](problem:agentic-loop-detect-repeating-action)

## Several agents sharing state

A **blackboard** is a shared dictionary. Any agent writes a value under a key, and the last write wins. Store the writer's name with each value, so a bad value is easy to trace.

A **handoff** moves the conversation to another agent. Routing rules are checked in order. Each rule is a keyword and a target. The first keyword found in the message, ignoring case, wins. With no match, the current agent stays.

_Practice:_ [Message-Passing Between Two Agents Over Shared State](problem:agentic-orchestration-message-passing-shared-state)

_Practice:_ [A Handoff Mechanism: Route to the Right Agent](problem:agentic-orchestration-handoff-route)

## Retries that do not repeat side effects

A retry is safe only if the call is safe to run twice. A charge that succeeded, followed by a lost reply, would charge the customer again. The fix is an **idempotency key**: a stable ID for each logical operation. The runtime runs a call the first time it sees a key and skips later calls with that key. For the keys `pay-1, pay-1, pay-2`, the results are run, skip, run.

Retries also need spacing. **Exponential backoff** waits $\min(c,\; b\,m^k)$ before retry $k$. With $b = 1$, $m = 2$, $c = 8$, the first six delays are 1, 2, 4, 8, 8, 8. **Jitter** randomizes each delay so clients do not retry in lockstep.

_Practice:_ [Idempotent Tool Execution Across Retries](problem:agentic-state-idempotent-execution)

_Practice:_ [Exponential Backoff & Jitter](problem:agentic-retry-with-backoff)

## Pausing and recovering a run

A paused run may resume only if its saved progress still matches the plan. The completed steps must be an exact **prefix** of the current plan. If any step differs, return `STATE_MISMATCH` and do not guess.

After a crash, recovery uses the **latest checkpoint at or before the crash step**. Checkpoints can be stored out of order, so compare step numbers, not list positions. With checkpoints at steps 2, 5 and 8 and a crash at step 6, recovery starts from step 5.

_Practice:_ [Pause an Agent Run and Resume It Later](problem:agentic-state-pause-resume-run)

_Practice:_ [Recover an Interrupted Agent From Its Last Checkpoint](problem:agentic-state-recover-from-checkpoint)

## Learning from past runs

Store each run as a success or a failure first. Rank past runs for a new task by shared tags. Reuse a plan only for an exact task match. Match failure text against known error patterns, in order, and return the first lesson found, or admit that none fits.

Test whether memory helps with an A/B run on the same tasks. For `with = [T, T, F, T]` and `without = [T, F, F, T]`, the success rates are 0.75 and 0.5, a gain of 0.25. Also count tasks only the memory version solved (here, 1).

_Practice:_ [Store Successful and Failed Agent Trajectories](problem:agentic-learning-store-trajectories)

_Practice:_ [Retrieve Past Trajectories for a Similar Task](problem:agentic-learning-retrieve-similar-trajectories)

_Practice:_ [Experience-Based Planning From Past Runs](problem:agentic-learning-experience-based-planning)

_Practice:_ [Extract Reusable Lessons From a Failed Run](problem:agentic-learning-extract-lesson-from-failure)

_Practice:_ [Compare an Agent With and Without Experience](problem:agentic-learning-compare-with-without-experience)

## Plans as graphs

A planner's tasks form a directed acyclic graph (DAG). An executor needs a **topological order**, where every task comes after its dependencies. Kahn's method builds one: repeatedly take a task whose dependencies are done. When several are ready, take the one listed first. That tie-break makes the answer unique.

Group tasks into **stages**. A task's stage is 0 with no dependencies, and otherwise one more than its deepest dependency. Tasks in one stage can run in parallel. The **critical path**, the longest chain of dependent work in time, sets the fastest possible finish.

Worked example. Research takes 3 units, outline 2, draft 4 (needs both), and proofread 1 (needs draft). Draft finishes at $\max(3, 2) + 4 = 7$. Proofread finishes at 8, so the critical path is 8.

Check a model-written plan before running it: every tool must exist, and every dependency must point to an earlier step. When a step fails, a **replan** keeps the finished steps, swaps in a fallback tool, and drops satisfied dependencies.

_Practice:_ [Decompose a Goal Into an Ordered Sub-Task List](problem:agentic-loop-decompose-goal-subtasks)

_Practice:_ [Workflow DAG Ordering](problem:agentic-dag-execution-order)

_Practice:_ [Parallel Stages & Critical Path](problem:agentic-parallel-stages)

_Practice:_ [Plan Validation](problem:agentic-plan-validation)

_Practice:_ [Replanning After Failure](problem:agentic-replan-after-failure)

## Choosing between plans

Compare plans by **expected utility**: value times the chance of success, minus cost. With success chance $p$ and up to $n$ attempts, the success chance is $1 - (1-p)^n$. The expected cost is $c\sum_{k=0}^{n-1}(1-p)^k$, because a later attempt is paid for only when the earlier ones failed.

Worked example. Plan A has $p = 0.6$, cost 1 per attempt, and up to 3 attempts. Plan B has $p = 0.95$ and cost 10 for one attempt. A success is worth 20, and cost has weight 1. Plan A succeeds with probability $1 - 0.4^3 = 0.936$ and costs $1 + 0.4 + 0.16 = 1.56$, so its utility is $20 \times 0.936 - 1.56 = 17.16$. Plan B has utility $20 \times 0.95 - 10 = 9.0$. The cheap plan with retries wins. Real retries are often correlated, so measure them when you can.

_Practice:_ [Expected-Utility Plan Selection](problem:agentic-plan-selection-expected-utility)

## Common mistakes

- **Reporting the wrong stop reason.** Check `finish`, then steps, then time.
- **Counting all failures, not consecutive ones.** A noisy run gets abandoned too early. Reset the counter on every success.
- **Retrying a side effect without a key.** A payment is charged twice. Use one idempotency key per logical operation, reused on every retry.
- **Resuming without checking the checkpoint.** Require the completed steps to be an exact prefix of the current plan.
- **Choosing a plan by price alone.** Compare expected utility, including retries.

## Check yourself

1. Why must the `finish` action be checked before the observation lookup?
2. In the example with a 4-step and 60-second budget, why is the reason `STEP_BUDGET` at step 4?
3. With the keyword `error` and a threshold of 2, at which step is the run abandoned for the observations `ok, error, error, ok, error`?
4. Why does topological ordering need a tie-break rule?
5. A plan has success chance 0.6 per attempt and cost 1 per attempt. What are its success chance and expected cost with 2 attempts?

<details class="answers">
<summary>Show answers</summary>

1. `finish` is not a request for information, so it has no real observation. A lookup would be a category error. The check must come first so the lookup never happens.
2. Both limits are passed at step 4, and the step rule is checked first. A time stop is reported only when no earlier rule fires.
3. Step 3. The running counts are 0, 1, 2, 0, 1, so the threshold of 2 is first reached at step 3.
4. Many valid orders exist. A tie-break, such as list order, makes the answer unique and checkable.
5. Success chance $1 - 0.4^2 = 0.84$. Expected cost $1 + 0.4 = 1.4$.

</details>
