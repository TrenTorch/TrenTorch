---
name: research-mot-decoupled-global-attention
title: 'Mixture-of-Transformers: Decoupled Global Attention'
tags: [research-papers, transformers, multimodal, attention]
difficulty: Intermediate
---

## Statement

### The problem, from first principles

Unlike Mixture-of-Experts—which replicates only FFN layers and leaves attention projections shared—MoT discovers that decoupling `Q`, `K`, `V`, and `O` matrices by modality gives major multimodal efficiency gains, while keeping scaled dot-product attention global across all interleaved tokens.

### From theory to code

Implement `mot_decoupled_global_attention(x, modality_ids, attn_params, num_heads)`:

- Project each token's `q_i`, `k_i`, `v_i` with its modality's matrices `W_q^(m_i)`, `W_k^(m_i)`, `W_v^(m_i)`.
- Reshape into `(num_heads, S, D // num_heads)` and evaluate causal multi-head scaled dot-product attention jointly over all `S` tokens regardless of modality.
- Concatenate heads back to `(S, D)` and apply each token's modality output projection `W_o^(m_i)`.

### Constraints

- `D` is divisible by `num_heads`.
- Handle missing modalities in `attn_params` cleanly.
- Enforce a strict causal mask so future tokens never affect earlier positions.
- Do not mutate inputs; use only `numpy`.

### Hints

<details>
<summary>Hint 1</summary>

Project into pre-allocated `(S, D)` buffers `Q, K, V` per non-empty modality mask `modality_ids == m`, run standard causal softmax attention over `(num_heads, S, d_head)` using `-np.inf` above the diagonal (`k=1`), concatenate back to `(S, D)`, and apply `w_o` per modality mask.

</details>

## Theory

### The simple version

Every modality learns its own linear adapter (`W_Q^m, W_K^m, W_V^m`) to translate text, images, or speech into a shared attention query-key coordinate system. Once inside attention, text tokens freely read image keys and visual tokens freely attend back to earlier text prompts before translating back out via `W_O^m`.

### The formula

$$\text{Attn}(Q, K, V) = \text{softmax}\!\left(\frac{Q K^{\top}}{\sqrt{d_k}} + M\right) V, \qquad \text{out}_m = \text{Attn}_m\, W_O^{(m)}$$

### How NumPy/PyTorch actually implements this

Production MoT feeds the unified `(B, S, num_heads, d_head)` tensors directly into FlashAttention-2 with standard causal or block-causal masks, achieving full kernel fusion between the modality-sliced QKV and O GEMMs.

## Explanation

By decoupling `4D^2` attention projection weights alongside the `3D^2` FFN per modality, MoT eliminates cross-modal interference inside attention projections without splitting the unified context window.
