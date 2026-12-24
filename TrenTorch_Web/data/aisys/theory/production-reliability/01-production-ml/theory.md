# Production ML

A model that works in a notebook is not yet a product. It must be recorded, versioned, reproducible, rolled out safely, watched after release, and served at a cost the business can pay. This chapter covers those steps in the order a team meets them: tracking runs, naming versions, making results repeatable, shipping changes, detecting drift, and serving efficiently.

## Track runs and name versions

Log each run's hyperparameters, metrics and artifacts. Without that record, nobody can say which settings gave last month's good result.

A **model registry** sits between experiments and deployment. A run is promoted to a numbered version, such as `v2`. Exactly one version is marked as the one in production. Promoting `v2` retires `v1`, so two versions never serve at once.

_Practice:_ [Experiment Tracking: Logging Hyperparameters, Metrics and Artifacts per Run](problem:production-ml-experiment-tracking)

_Practice:_ [Model Versioning and a Model Registry: Promoting a Run to a Named, Deployable Version](problem:production-ml-model-registry-versioning)

## Version the data

A file name such as `train_v3.csv` can point to different bytes after a re-export. Identify a dataset by a SHA-256 hash of its content.

A naive hash depends on row order. Two exports with the same rows in a different order hash differently. Sort the rows first, then hash:

```python
import hashlib

rows = [(1, "a"), (2, "b"), (3, "c")]
naive = hashlib.sha256(repr(list(reversed(rows))).encode()).hexdigest()
canon = hashlib.sha256(repr(sorted(reversed(rows))).encode()).hexdigest()
print(naive == hashlib.sha256(repr(rows).encode()).hexdigest())  # False
print(canon == hashlib.sha256(repr(sorted(rows)).encode()).hexdigest())  # True
```

_Practice:_ [Dataset Versioning: Why "the Same CSV" Is Not Reproducible Without a Hash](problem:production-ml-dataset-versioning-hashing)

## Make results repeatable

A run has several sources of randomness: weight initialization, shuffling, and dropout. Seed each generator you use. Seeding NumPy does not seed Python's `random` module, and the reverse is also true.

With a seeded generator, the output is fixed. `np.random.default_rng(0).random(2)` gives `[0.637, 0.270]` every time. `random.Random(0).random()` gives `0.844`, and that value is independent of the NumPy stream. A run is reproducible only when a fixed seed gives identical results on repeated trials. Save the seeds with the run record.

_Practice:_ [Reproducibility: Pinning Every Source of Randomness in a Training Run](problem:production-ml-reproducibility-seeding)

## Pipelines and CI

A notebook runs cells in whatever order someone clicked. A pipeline writes each step as a node and each dependency as an edge. Any valid order respects every edge. Python's standard library can compute one:

```python
from graphlib import TopologicalSorter

deps = {"featurize": {"clean"}, "train": {"featurize"}, "evaluate": {"train"}}
print(list(TopologicalSorter(deps).static_order()))
# ['clean', 'featurize', 'train', 'evaluate']
```

A cycle makes the order impossible, and the sorter raises an error.

Model tests cannot demand exact outputs. Gate a release on rules such as "at least 95% of predictions fall in range." A failed gate blocks the deploy.

_Practice:_ [Training Pipelines: Turning a Notebook Into a Reproducible, Scheduled DAG](problem:production-ml-training-pipelines-dag)

_Practice:_ [CI/CD for ML: Testing a Model Like You Would Test Code Before It Ships](problem:production-ml-ci-cd-for-ml)

## Roll out a change safely

A **canary** sends a small share of real traffic to the new model. Assign traffic by a stable hash of the request ID, so the same request always takes the same path. The bucket is `int(sha256(id), 16) % 100`, and a request goes to the canary when its bucket is below the percentage. Over 10,000 request IDs, a 10% canary got 9.6% of traffic.

A **shadow** deployment runs the new model on every request, but never returns its output to users. Its predictions are only compared with the live model's.

An **A/B test** splits traffic between the old model and the new one and measures the outcome that matters, such as conversions. Compare the two rates with a significance test, as in the mathematics chapter. For 120 and 150 conversions out of 1,000 each, the two-sided p-value is $0.0496$. That is just under $0.05$, which is weak evidence. Roll back if the new model loses, and do not declare a winner from one marginal result.

_Practice:_ [Canary Deployment: Rolling a New Model Out to a Small Slice of Traffic First](problem:production-ml-canary-deployment)

_Practice:_ [Shadow Deployment: Running a New Model Silently Alongside the Live One](problem:production-ml-shadow-deployment)

_Practice:_ [A/B Testing a Model Change, and Rolling Back When It Loses](problem:production-ml-ab-testing-rollback)

## Watch for drift

**Data drift** means the inputs change. The **population stability index** (PSI) compares the expected and actual bin proportions:

$$\text{PSI} = \sum_i (A_i - E_i) \ln \frac{A_i}{E_i}$$

With expected bins $[0.25, 0.25, 0.25, 0.25]$ and actual bins $[0.1, 0.2, 0.3, 0.4]$, PSI is $0.228$. A common reading is that below $0.1$ means no real shift, and above $0.25$ means a significant one. This value sits in the moderate range.

**Concept drift** means the link between inputs and the right answer changes. The inputs can look the same. A sliding-window accuracy catches it. For correctness flags $1, 1, 0, 1, 0, 0, 0, 1$ and a window of 4, the windowed accuracy falls from $0.75$ to $0.25$.

Degradation can be forecast. If accuracy is $0.88$, the baseline is $0.90$, the tolerance is $0.03$, and accuracy falls $0.001$ per day, the remaining budget is $0.88 - (0.90 - 0.03) = 0.01$. That is $0.01 / 0.001 = 10$ days before the tolerance is breached.

Retrain on a schedule, on a trigger, or continuously. Scheduled retraining can run when nothing changed. Triggered retraining needs a reliable monitor.

_Practice:_ [Data Drift: The Input Distribution Shifting After Deployment](problem:production-ml-data-drift-psi)

_Practice:_ [Concept Drift: The Relationship Between Inputs and the Target Shifting](problem:production-ml-concept-drift-sliding-window)

_Practice:_ [Model Degradation Over Time, and Deciding When to Retrain](problem:production-ml-model-degradation-retrain-trigger)

_Practice:_ [Retraining Strategies: Scheduled, Triggered, and Online Learning](problem:production-ml-retraining-strategies)

## Serve efficiently

Online serving answers each request on arrival, as a fraud check needs. Batch serving scores a large set on a schedule, as nightly scoring does.

With 100 requests, 2 ms of work each, and a 10 ms overhead per call, serving them one at a time costs $100 \times 12 = 1200$ ms. Batches of 10 cost $100 \times 2 + 10 \times 10 = 300$ ms. The formula is $N \cdot p + \lceil N / B \rceil \cdot o$.

A dynamic window closes a batch when it fills or when its time limit passes, whichever comes first. A size-only rule can leave a lone request waiting in a quiet period. A time-only rule can build an oversized batch during a burst. With a size limit of 4 and a 10 ms window, arrivals at 0, 2 and 3 ms close at 10 ms, and four arrivals from 15 to 18 ms close at 18 ms.

A prefix cache keeps the computed state for a shared start, such as a system prompt. When it is full, evict the least recently used entry. Feeding `A, B, A, C, B` into a two-slot LRU cache gives miss, miss, hit, miss, miss. `B` is evicted by `C`.

In speculative decoding, a small draft model proposes several tokens, and the large model checks them in one pass. With acceptance rate $\alpha = 0.8$ and 4 draft tokens, the expected number of tokens per large-model pass is $(1 - \alpha^{5}) / (1 - \alpha) = 3.36$.

Under a hard budget, filter first: a 230 ms model is out at a 200 ms limit, however good. Then take the best of the rest.

_Practice:_ [Online vs. Batch Inference: Request-by-Request vs. Scheduled Bulk Scoring](problem:production-ml-online-vs-batch-inference)

_Practice:_ [Compare Individual vs. Batched Processing Cost](problem:production-inference-compare-batching-strategies)

_Practice:_ [Dynamic Windowed Batching of Inference Requests](problem:production-inference-dynamic-windowed-batching)

_Practice:_ [Simulate an LRU-Evicted Prefix Cache](problem:production-inference-simulate-prefix-cache-lru)

_Practice:_ [Simulate Speculative Decoding](problem:production-inference-simulate-speculative-decoding)

_Practice:_ [Pick the Best Model That Fits a Latency Budget](problem:production-inference-pick-model-under-budget)

## Common mistakes

- **Hashing rows in whatever order they arrive.** Sort or canonicalize first, or identical data gets different versions.
- **Seeding one library and assuming reproducibility.** Seed each random source you use.
- **Promoting a model without retiring the old one.** Keep exactly one production version.
- **Treating a p-value of $0.0496$ as proof.** It is near the threshold. Collect more data before deciding.
- **Setting the batch window too long.** A lone request waits for the window to close, which adds latency.

## Check yourself

1. Why does sorting rows before hashing make the dataset version stable?
2. Two runs use seed 0 for NumPy but no seed for Python's `random`. Are they reproducible?
3. Expected bins are $[0.5, 0.5]$ and actual bins are $[0.5, 0.5]$. What is PSI?
4. Accuracy is $0.90$, the baseline is $0.92$, the tolerance is $0.05$, and it falls $0.002$ per day. How many days before the tolerance is breached?
5. A model is at 180 ms and another at 210 ms, with a 200 ms budget and better quality for the slower one. Which is eligible?

<details class="answers">
<summary>Show answers</summary>

1. Row order does not change the content. Sorting gives one canonical order, so the same data always produces the same hash.
2. No. The Python stream is unseeded, so its values differ between runs.
3. PSI is $0$, since $A_i = E_i$ makes every term zero.
4. Budget is $0.90 - (0.92 - 0.05) = 0.03$. Divided by $0.002$ gives $15$ days.
5. Only the 180 ms model. The 210 ms model breaks the hard limit, however good its quality.

</details>
