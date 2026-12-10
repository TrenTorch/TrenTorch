---
name: research-mot-modality-token-grouping
title: 'Mixture-of-Transformers: Modality Token Grouping'
tags: [research-papers, transformers, multimodal, sparse-models]
difficulty: Beginner
---

## Statement

### The problem, from first principles

Dense multimodal transformers force text subwords, image patches, and speech units through identical feed-forward weights, causing cross-modal gradient interference. **Mixture-of-Transformers** (Liang et al., 2025) eliminates that contention by giving every modality its own SwiGLU weights while executing sparsely: each token runs only through its own known modality branch.

### From theory to code

Implement `mot_grouped_swiglu(x, modality_ids, ffn_params)` matching Algorithm 1 of the paper:

- Given `x` of shape `(B, S, D)` and integer `modality_ids` of shape `(B, S)`
- Group token vectors by modality `m` into contiguous slices (skipping any modality absent from the batch)
- Apply modality `m`'s SwiGLU FFN and scatter outputs back into their original `(B, S, D)` sequence positions.

### Constraints

- Do not run all `K` FFNs over the full tensor and zero-mask afterward; evaluate each modality slice sparsely.
- Handle missing modalities (`0` tokens of modality `m`) without error.
- Different modalities may use different `D_ff` widths in `ffn_params`.
- Do not mutate `x`, `modality_ids`, or `ffn_params`; use only `numpy`.

### Hints

<details>
<summary>Hint 1</summary>

Reshape `(B, S, D)` to `(B * S, D)` and `modality_ids` to `(B * S,)`. Allocate `out = np.zeros((B * S, D))`. For each `m, weights in ffn_params.items()`, build `mask = flat_ids == m`, skip if `not np.any(mask)`, evaluate SwiGLU on `flat_x[mask]`, assign to `out[mask]`, and reshape back to `(B, S, D)`.

</details>

## Theory

### The simple version

Instead of asking a learned router network where each token should go (as Mixture-of-Experts does), MoT takes advantage of the fact that every multimodal sequence already carries exact modality IDs at input time. Grouping by modality gives deterministic sparse routing with zero auxiliary load-balancing loss.

### The formula

$$\text{SwiGLU}_m(u) = \bigl(\text{SiLU}(u W_{\text{gate}}^{(m)}) \odot (u W_{\text{up}}^{(m)})\bigr) W_{\text{down}}^{(m)}, \qquad \text{SiLU}(z) = z \cdot \sigma(z)$$

### How NumPy/PyTorch actually implements this

Multi-GPU training frameworks like Fairseq/Meta Lingua gather per-modality token indices via `torch.nonzero` or boolean slicing, run dense contiguous cuBLAS GEMMs per modality on-device with no all-to-all scatter, and index-add back into the residual buffer.

## Explanation

Grouping tokens by `modality_ids == m` keeps active FLOPs per token identical to a single dense SwiGLU block while storing `K` independent feed-forward experts—cutting wall-clock GPU training time without changing active inference FLOPs.
