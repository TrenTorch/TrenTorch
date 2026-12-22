---
name: lm-activation-patching
title: Activation Patching
tags: [interpretability, causal-intervention, circuits]
difficulty: Advanced
---

## Statement

### The problem, from first principles

A probe shows that information is _present_; it does not show the model _uses_ it. To test causal importance we intervene. Run the model on a clean prompt where it answers correctly and on a corrupted prompt where it answers wrongly. Then rerun the corrupted prompt but **patch in** one activation copied from the clean run. If that single patch restores the correct behavior, the activation carries information the answer depends on. Scanning every position or component gives a map of where the computation happens. Results are reported as a **recovery fraction**: 0 means the patch changed nothing and 1 means it fully restored the clean behavior.

### From theory to code

Implement `patch_rows`, `recovery` and `patching_scan`.

### Constraints

- `patch_rows(clean, corrupt, rows)` returns a copy of the corrupted activations `corrupt` (shape `(T, d)`) with the listed rows replaced by the same rows of `clean`.
- `recovery(clean_metric, corrupt_metric, patched_metric)` is `(patched - corrupt) / (clean - corrupt)`.
- `patching_scan(model, clean, corrupt)` calls `model(acts)` (a function from a `(T, d)` array to a scalar metric such as a logit difference) once on the clean activations and once on the corrupted ones, then once per position `t` with only row `t` patched. It returns the array of recovery fractions, one per position.
- Do not modify `clean` or `corrupt`.

### Hints

<details>
<summary>Hint 1</summary>

The scan is a loop over positions that reuses `patch_rows` and `recovery`.

</details>

<details>
<summary>Hint 2</summary>

Compute the clean and corrupted metrics once, outside the loop.

</details>

## Theory

### The simple version

Picture two identical engines, one working and one broken. Swap one part from the working engine into the broken one and start it. If the engine runs, that part was the fault. Doing this for every part, one at a time, maps out which parts matter. Activation patching does the same to a model. It copies one internal value from a correct run into a broken run and checks whether the answer is repaired.

### The formula

Set up two runs of the same model. The **clean** run is a prompt where the model answers correctly. The **corrupt** run is a similar prompt where it answers wrongly. Let $m(\cdot)$ be a number that measures the answer, such as the logit of the correct token minus the logit of the wrong token. Patching position $t$ means: take the corrupt run, replace the activation at position $t$ with the clean value, and rerun the rest of the model. The **recovery** is:

$$
\text{recovery}(t) = \frac{m(\text{corrupt with row } t \leftarrow \text{clean}) - m(\text{corrupt})}{m(\text{clean}) - m(\text{corrupt})}
$$

A recovery of 0 means the patch changed nothing. A recovery of 1 means the patch fully restored the clean answer. Values above 1 or below 0 are possible, and they are not errors.

When $m$ is a weighted sum of the activations, $m(a) = \sum_t \sum_k w_{t,k}\, a_{t,k}$, the recoveries add up to exactly 1. Each row's recovery equals its share of the total clean-minus-corrupt difference. The lesson's tests check this property.

### Worked example

Use three positions, each with one number, and a weighted-sum metric with weights $w = [1, 2, 1]$.

Clean activations: $[1, 2, 3]$. Corrupt activations: $[0, 0.5, 1]$.

- Metric on the clean run: $1(1) + 2(2) + 1(3) = 8$.
- Metric on the corrupt run: $1(0) + 2(0.5) + 1(1) = 2$.
- Total gap: $8 - 2 = 6$.

Patch position 0. The corrupt run becomes $[1, 0.5, 1]$, with metric $1 + 1 + 1 = 3$. Recovery $= (3 - 2)/6 = 0.1667$.

Patch position 1. The corrupt run becomes $[0, 2, 1]$, with metric $0 + 4 + 1 = 5$. Recovery $= (5 - 2)/6 = 0.5000$.

Patch position 2. The corrupt run becomes $[0, 0.5, 3]$, with metric $0 + 1 + 3 = 4$. Recovery $= (4 - 2)/6 = 0.3333$.

The three recoveries add to $0.1667 + 0.5000 + 0.3333 = 1.0000$. Position 1 carries half of the effect, so it matters most.

### Common mistakes

- **Mismatched prompts.** If the clean and corrupt prompts have different lengths, positions do not line up, and a patch compares unlike things. Keep the two prompts the same shape.
- **A tiny gap in the denominator.** If the clean and corrupt metrics are nearly equal, the division blows up. Check the gap before trusting any recovery.
- **Reading one patch as a full explanation.** Other paths in the model can repair the answer too, so a low recovery at one position does not prove that position is unimportant.
- **Using zeros as the corrupt run.** Zeros are an unusual input and can push the model into a strange state. A real corrupt prompt is a cleaner baseline.
- **Expecting recovery to stay between 0 and 1.** It can exceed 1 or go below 0, as the lesson's tests show.

### How this is done in practice

Libraries such as TransformerLens and nnsight provide hooks that patch at any layer, head or position. Path patching extends the idea to edges between components, so you can ask whether one component affects another through a specific route. The metric is usually the logit difference between the correct answer token and the wrong one. The direct logit attribution note splits that same quantity into one part per component.

### Sources

- [Locating and Editing Factual Associations in GPT](https://arxiv.org/abs/2202.05262)
- [A Mathematical Framework for Transformer Circuits](https://transformer-circuits.pub/2021/framework/index.html)

## Explanation

The scan is a causal experiment run in a loop. The recovery normalization makes scans comparable across prompts, and the linearity property in the tests gives a clean mathematical check on the implementation.
