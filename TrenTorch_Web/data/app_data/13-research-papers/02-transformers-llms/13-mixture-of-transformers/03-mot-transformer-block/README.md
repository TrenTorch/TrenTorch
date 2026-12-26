---
name: research-mot-transformer-block
title: 'Mixture-of-Transformers: Full MoT Block'
tags: [research-papers, transformers, multimodal, llm]
difficulty: Advanced
---

## Statement

### The problem, from first principles

Even normalization scales differ wildly across modalities—especially in hybrid settings like Transfusion where text activations evolve differently from noisy diffusion image latents. Complete MoT decoupling therefore replicates pre-attention RMSNorm, attention QKVO projections, post-attention RMSNorm, and SwiGLU FFNs per modality inside every block.

### From theory to code

Implement `mot_block_forward(x, modality_ids, block_params, num_heads, eps=1e-6)`:

- Apply modality-specific attention RMSNorm (`attn_norm`) before computing decoupled QKV projections and global causal multi-head attention + modality `W_o` output projection.
- Add the attention residual `h = x + attn_out`.
- Apply modality-specific FFN RMSNorm (`ffn_norm`), evaluate grouped SwiGLU (`w_gate`, `w_up`, `w_down`), and return `h + ffn_out`.

### Constraints

- RMSNorm normalizes over the last feature axis with `eps=1e-6`: `(v / sqrt(mean(v^2) + eps)) * gamma`.
- All weights are provided per modality in `block_params[m]`.
- Handle missing modalities without error; do not mutate inputs; use only `numpy`.

### Hints

<details>
<summary>Hint 1</summary>

Reuse the modality-mask slice pattern three times cleanly: once for `(attn_norm, Q, K, V)`, once after global causal attention for `w_o`, and once for `(ffn_norm, SwiGLU)` on `h = x + attn_out`.

</details>

## Theory

### The simple version

Every token-independent operator in the transformer layer reads from that token's dedicated modality bank, leaving global self-attention as the single shared communication fabric joining all modalities in the residual stream.

### The formula

$$h_i = x_i + \mathrm{MoTAttn}(\mathrm{RMSNorm}_{\mathrm{attn}}^{(m_i)}(x))_i, \qquad y_i = h_i + \mathrm{SwiGLU}^{(m_i)}\!\bigl(\mathrm{RMSNorm}_{\mathrm{ffn}}^{(m_i)}(h_i)\bigr)$$

### How NumPy/PyTorch actually implements this

In Meta's MoT implementation, every Llama RMSNorm and Linear parameter tensor carries a parallel copy per modality inside each transformer layer; DDP/FSDP shards all parameter copies transparently without dynamic MoE collectives.

## Explanation

Decoupling both normalization layers alongside attention and FFN weights finishes the full Algorithm 1 layer from Liang et al. (2025), yielding ~2x–3x step efficiency on 7B Chameleon, Speech, and Transfusion pre-training.
