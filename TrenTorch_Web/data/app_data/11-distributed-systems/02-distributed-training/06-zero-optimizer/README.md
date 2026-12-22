---
name: dist-zero-memory-optimization
title: ZeRO Optimizer Stages
tags: ['dist']
difficulty: Advanced
---

## Statement

### The problem

Data parallel training keeps a **full copy of everything** on every GPU, which wastes most of the memory. **ZeRO** (Zero Redundancy Optimizer) removes the duplicates by splitting ("sharding") the training state across the `N` GPUs.

For a model with `P` parameters trained with mixed precision and Adam, the state per parameter is:

| item                                                                        | bytes per parameter |
| --------------------------------------------------------------------------- | ------------------- |
| `float16` parameters                                                        | 2                   |
| `float16` gradients                                                         | 2                   |
| optimizer state: `float32` master weights (4) + momentum (4) + variance (4) | 12                  |

That is 16 bytes per parameter on every GPU without ZeRO. The stages shard progressively more across the `N` GPUs:

- **Stage 0:** nothing is sharded (plain data parallelism): `2 + 2 + 12` per GPU.
- **Stage 1:** the optimizer state is sharded: `2 + 2 + 12 / N`.
- **Stage 2:** the optimizer state and the gradients are sharded: `2 + (2 + 12) / N`.
- **Stage 3:** the parameters are sharded too: `(2 + 2 + 12) / N`.

Implement two functions. The signatures are already in the editor. (Ignore the memory for activations and buffers.)

- `solve(num_params, stage, n_gpus)` returns the number of bytes each GPU needs for the model state, as a `float`. Raise `ValueError` if `stage` is not 0, 1, 2 or 3, or if `n_gpus < 1`.
- `max_params(memory_bytes, stage, n_gpus)` returns the **largest integer** number of parameters that fits in `memory_bytes` per GPU. Use exact integer arithmetic, not floating point.

### Example

For a 7.5 billion parameter model on 64 GPUs: stage 0 needs 120 GB, stage 1 needs 31.4 GB, stage 2 needs 16.6 GB, stage 3 needs 1.9 GB per GPU (1 GB = `10**9` bytes).

`max_params(80 * 10**9, 0, 8)` is `5 * 10**9`: 16 bytes per parameter, and `80e9 / 16 = 5e9`.

### Constraints

- `0 <= num_params <= 10**13`, `1 <= n_gpus <= 10**5`, `memory_bytes >= 0`.
- `max_params` must be exact for very large values (`10**13`), so use integers.

### Hints

<details>
<summary>Hint 1</summary>

Write the bytes per parameter as a fraction `numerator / n_gpus`. For stage 1, that is `(4 * n_gpus + 12) / n_gpus`. Then `solve` is `num_params * numerator / n_gpus`.

</details>

<details>
<summary>Hint 2</summary>

`P * num / n <= mem` is the same as `P <= mem * n / num`, so the answer is `mem * n // num` with integer division.

</details>

## Theory

### The simple version

Four friends each carry the whole encyclopedia to a quiz. It is far lighter if each carries one quarter and they pass the volume that is needed around when the question comes up.

### Key principles

- In plain data parallelism the optimizer state is the largest part (12 of 16 bytes) and it is **identical on every GPU**. Sharding it (stage 1) is almost free in communication.
- Stage 2 also shards gradients: instead of an all-reduce, a **reduce-scatter** gives each GPU just its slice.
- Stage 3 shards the parameters: each layer's weights are **all-gathered** just before they are used and freed afterwards. This costs extra communication (about 1.5 x) but the memory shrinks in proportion to `N`.
- The result: memory per GPU falls like `1 / N`, so adding GPUs lets you train **bigger** models, not only faster ones.
- PyTorch FSDP and DeepSpeed ZeRO implement these stages; the numbers follow the ZeRO paper (Rajbhandari et al., 2020).

## Explanation

For every stage the solution has the bytes per parameter as `numerator / n_gpus`: stage 0 is `16 * n_gpus`, stage 1 is `4 * n_gpus + 12`, stage 2 is `2 * n_gpus + 14` and stage 3 is `16`. `solve` returns `num_params * numerator / n_gpus`. `max_params` solves `P * numerator <= memory * n_gpus` for the largest integer `P`, which is `memory * n_gpus // numerator`.
