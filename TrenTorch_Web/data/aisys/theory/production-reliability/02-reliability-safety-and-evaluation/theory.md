# Reliability, Safety and Evaluation

An agent that calls models and tools can fail in many ways. Its output can be malformed, invented, or unsafe. A tool can leak a secret. A run can be slow or expensive, and nobody can tell which step caused it. This chapter covers the checks that catch those failures: output guardrails, safe tool boundaries, traces and cost records, failure triage, and honest benchmarking.

## Check the output

A model's answer must be checked before anything uses it. The simplest check is a closed set. If a classifier may only answer `spam` or `ham`, accept the reply only when its stripped text is one of those strings. If the reply is anything else, retry, and stop after a fixed number of attempts. Do not guess what the model meant.

A hallucination check tests whether each claim appears in the retrieved context. Split the answer into claims, then look for each one in the context. A claim with no match is flagged. Exact substring matching is crude, since it misses paraphrases. It is cheap and has no false alarms on verbatim text.

```python
context = ["Paris is the capital of France."]
claims = ["Paris is the capital of France", "It has 3 million people"]
flagged = [c for c in claims if not any(c in s for s in context)]
print(flagged)  # ['It has 3 million people']
```

An LLM-as-judge harness scores a transcript against a rubric. Give each pattern its points at most once per turn. Repeating the word "error" three times in one turn usually means one problem, not three. Points are summed across turns.

_Practice:_ [Enforce a Valid Output Format With Retry](problem:agentic-guardrails-enforce-format-retry)

_Practice:_ [Detect Hallucination Against Retrieved Context](problem:agentic-guardrails-detect-hallucination)

_Practice:_ [An LLM-as-Judge Harness for Agent Transcripts](problem:agentic-guardrails-llm-judge-harness)

## Protect the tool boundary

A tool can return more than the agent needs. A customer record may include a card number, and a shell command may echo an API key. Scrub the output at the tool boundary, before it reaches the model, the logs, or another agent. Once a secret is in the model's context, it can be repeated in an answer.

```python
import re

CARD = re.compile(r"\b\d{4}(?:[ -]?\d{4}){3}\b")
print(CARD.sub("[REDACTED]", "Card 1234 5678 9012 3456 used"))
# Card [REDACTED] used
```

An audit log records every action the agent takes: when, which tool, and with what arguments. It is append-only and in the order the actions happened. Its value is that it is a faithful record. If a permission check is bypassed, the log shows what really happened, so do not filter or summarize it.

_Practice:_ [Sanitize a Tool's Output Before It Reaches the Model](problem:agentic-security-sanitize-tool-output)

_Practice:_ [Build an Audit Log of Agent Actions](problem:agentic-security-audit-log)

## See what a run did

A **trace** lists each step of a run with a start offset and a duration. Walk the steps in order, keeping a running clock. Each step starts where the clock is, then the clock advances by its duration. Durations $[0.5, 1.2, 0.3]$ seconds give offsets $[0, 0.5, 1.7]$, and the run lasts $2.0$ seconds. Storing offsets makes "what was happening at second 1.0" a direct lookup.

Latency breakdown groups time by component. For retrieval $0.4$, an LLM call $1.5$, a tool $0.2$, and a second LLM call $0.9$ seconds, the LLM total is $2.4$ and the run is $3.0$ seconds. The breakdown shows that the LLM is where to look.

Cost is per call. Price input and output tokens separately, per thousand. A call with 1,000 input tokens at 2 cents per thousand and 500 output tokens at 8 cents per thousand costs $2 + 4 = 6$ cents. The run cost is the sum over every call, including calls to a different model.

Failure classification sorts raw error messages into categories by keyword. Check categories in a fixed order and stop at the first match. A message that mentions both a timeout and a rate limit then lands in one bucket, not two. Keep an `other` bucket for anything unmatched, so nothing is lost.

Replay up to the first failure by walking the recorded steps in order. Include the failed step, since it is the one to debug, and stop there. Steps after it never ran.

_Practice:_ [Build a Trace of an Agent Run](problem:agentic-observability-build-trace)

_Practice:_ [Break Down a Run's Latency by Component](problem:agentic-observability-latency-breakdown)

_Practice:_ [Compute the Total Cost of an Agent Run](problem:agentic-observability-compute-run-cost)

_Practice:_ [Classify Failures Into Categories](problem:agentic-observability-classify-failures)

_Practice:_ [Replay a Run's Steps Up to the First Failure](problem:agentic-observability-replay-until-failure)

## Measure optimizations honestly

A claim of speed is worth nothing without a repeatable measurement. Time the code several times and report the median and the spread, not one run. A single run can be an outlier from noise.

A benchmark needs a correct baseline. Take the naive matrix multiply, check its result, then swap in `@` and check that the result still matches with `np.allclose`. Speed without correctness is a broken program that runs fast. Measure both.

A capstone judge applies its rules in order. First, disqualify any result that does not reproduce or is wrong. Only then compare speed. Without that order, an unreproducible claim with a large number would beat a real, modest gain.

_Practice:_ [Build a Benchmark Harness (Reuses Profiling)](problem:rl-alignment-benchmark-harness)

_Practice:_ [Apply One Optimization, Measure Real Improvement](problem:rl-alignment-apply-optimization-measure-improvement)

_Practice:_ [Final Capstone: Submission/Report](problem:rl-alignment-capstone-report)

## Common mistakes

- **Retrying forever.** Cap the attempts, then fail loudly with the last output.
- **Matching secrets after they reach the model.** Scrub at the tool boundary.
- **Editing the audit log.** Only an unchanged record can show what happened.
- **Reporting a single timing.** Repeat the run and report the median with the spread.
- **Counting a repeated keyword as several failures.** One problem can repeat its words. Score it once.

## Check yourself

1. A classifier must answer `spam` or `ham`, and it replies `Spam!`. What does the format check do?
2. A tool returns `Card 1111 2222 3333 4444`. Where should it be scrubbed, and why there?
3. Durations are $[0.2, 0.7, 0.1]$ seconds. What is the offset of the third step?
4. A run has an LLM call costing 3 cents and a second LLM call costing 5 cents, plus a tool. What is the run cost?
5. Why must a benchmark check the result as well as the speed?

<details class="answers">
<summary>Show answers</summary>

1. It rejects `Spam!` because it is not an exact member of the allowed set, then retries, with a cap on attempts.
2. At the tool boundary, before the output reaches the model, logs, or another agent. Once a secret is in the context, it can be repeated.
3. $0.2 + 0.7 = 0.9$ seconds.
4. $3 + 5 = 8$ cents. The tool has no model cost in this example.
5. A fast result that is wrong is not an optimization. Checking correctness confirms the speed claim applies to the same answer.

</details>
