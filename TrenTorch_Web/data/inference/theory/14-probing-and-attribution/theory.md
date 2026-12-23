# Probing & Attribution

## The residual stream

Each block in a transformer **adds** its output to a running vector, the residual stream:

$$h_\ell = h_{\ell-1} + \text{Attn}_\ell(\text{Norm}(h_{\ell-1})), \qquad h_\ell \leftarrow h_\ell + \text{MLP}_\ell(\text{Norm}(h_\ell))$$

::figure residual | The final state is the embedding plus every block's contribution.

So the final state is a plain sum of terms, and the unembedding is linear. Those two facts support every method below. The methods answer different questions: what is represented, and what is used.

## Logit lens

Apply the final normalisation and $W_U$ to the residual after **each** layer, as if the model stopped there:

$$\text{lens}_\ell = \text{RMSNorm}(h_\ell)\, W_U$$

Track the rank of the correct token by layer. It is typically poor in early layers and improves sharply somewhere in the middle or late stack. The lens assumes intermediate states live in the same basis as the final one. When early layers look like noise, that may be a limit of the lens and not an absence of information. The tuned lens learns a small per-layer map to correct for this.

_Practice:_ [Logit Lens](problem:lm-logit-lens)

## Linear probes

Freeze the model, collect $h_\ell$ for labelled examples, and fit a logistic regression with an $L_2$ penalty. High held-out accuracy means the property can be read linearly at that layer.

It does **not** mean the model uses it. In 4,096 dimensions with a few hundred examples a linear classifier can fit almost any labelling, so compare against a control with shuffled labels, and only trust accuracy that the control cannot match.

_Practice:_ [Linear Probes](problem:lm-linear-probe)

## Direct logit attribution

Why did the model prefer token $a$ to token $b$? Because the final state is a sum $h_L = \sum_c x_c$ and the RMSNorm divides it all by one number $s$:

$$\text{logit}_a - \text{logit}_b = \sum_c \frac{x_c^\top (u_a - u_b)}{s}$$

where $u_a$ is token $a$'s unembedding column, with the norm's gain folded in. Each component gets a signed share, and the shares add up exactly to the logit difference. Verify that sum in code: it catches nearly every bug.

::viz dla | Rotate the readout direction and remove components

"Direct" is the limit. A head that writes something a later MLP reads and amplifies gets no credit here for that route.

_Practice:_ [Direct Logit Attribution](problem:lm-direct-logit-attribution)

## Steering vectors

Collect activations on contrasting inputs and take the difference of the means:

$$v = \frac{\bar h_+ - \bar h_-}{\lVert \bar h_+ - \bar h_- \rVert}, \qquad h' = h + \alpha v$$

Adding $\alpha v$ during generation pushes behaviour along that direction without changing any weight. Normalising $v$ makes $\alpha$ mean the same thing across concepts. It still has to be judged against the typical norm of $h$ at that layer: too small does nothing, too large produces gibberish. Choose the layer and $\alpha$ on held-out prompts, and check what else changed.

_Practice:_ [Steering Vectors](problem:lm-steering-vectors)

## Activation patching

Probing shows what is represented. Intervention tests what is **used**. Run a **clean** prompt and a **corrupted** one that differs in the fact of interest. Then copy one activation from the clean run into the corrupted run and measure how much of the behaviour returns:

$$\text{recovery} = \frac{m_{\text{patched}} - m_{\text{corrupt}}}{m_{\text{clean}} - m_{\text{corrupt}}}$$

::figure patching | One activation is transplanted and everything downstream is recomputed.

Recovery near 1 means that activation carries the difference. Near 0 means it does not. Values below 0 or above 1 are possible and informative. Sweeping over layers and token positions gives a map of where the information travels.

The two prompts must have the same token length, or positions do not correspond.

_Practice:_ [Activation Patching](problem:lm-activation-patching)

## Sparse autoencoders

Single neurons often respond to several unrelated things. One explanation is **superposition**: a model represents more features than it has dimensions, as overlapping directions, which works because few are active at once.

A **sparse autoencoder** looks for those directions with a wider, mostly-zero code:

$$f = \text{ReLU}\big((x - b_d)W_e + b_e\big), \qquad \hat x = f W_d + b_d$$

$$\mathcal{L} = \mathbb{E}\,\lVert x - \hat x \rVert_2^2 + \lambda\, \mathbb{E}\,\lVert f \rVert_1$$

The reconstruction term keeps the code faithful. The $L_1$ term keeps it sparse. Raising $\lambda$ trades reconstruction for sparsity, and it also shrinks the surviving activations toward zero. Keep decoder rows at unit norm, otherwise the model can cheat the penalty by shrinking $f$ and growing $W_d$. A learned feature is a hypothesis: confirm its meaning by reading what activates it and by intervening on it.

_Practice:_ [Sparse Autoencoders](problem:lm-sparse-autoencoder)

## Attribution patching: patching at scale

Patching one activation at a time costs one forward pass per site, and there can be millions of sites. A first-order Taylor expansion estimates all of them at once:

$$\Delta m(a) \approx (a_{\text{clean}} - a_{\text{corrupt}})^\top \nabla_a m \,\Big|_{\text{corrupt}}$$

Two forward passes and one backward pass give every estimate. It is accurate where the metric is close to linear between the two activations, and poor where it is not: saturated softmax attention is the usual offender, because the local gradient is near zero even though the full swap has a large effect. Use it to shortlist sites, then patch those exactly.

## Judging a sparse autoencoder

Reconstruction error alone does not show that the dictionary preserved what the model uses. Report three numbers:

- **$L_0$**: the average number of active features per input. This is the sparsity you actually got.
- **Loss recovered**: substitute $\hat x$ for $x$ inside the model and see how much of the language-modelling loss survives, compared with zeroing the activation.
- **Dead features**: the fraction that never fire, which is wasted dictionary capacity.

TopK autoencoders replace the $L_1$ penalty by keeping exactly the $k$ largest activations. That fixes $L_0$ directly and avoids the shrinkage that $L_1$ causes.

Even a good dictionary is one decomposition among several. Different seeds and widths give different features, and widening it tends to split one feature into several narrower ones. Treat a feature as a useful handle, not as the unit the model itself computes with.

## A worked example of direct logit attribution

Suppose the model prefers " Paris" to " Rome" by a logit difference of 3.7. Splitting the final residual stream into its parts gives:

| Component          | Contribution to the difference |
| ------------------ | ------------------------------ |
| Token embedding    | +0.5                           |
| Attention head 5.1 | +2.1                           |
| MLP in layer 3     | +1.4                           |
| All other parts    | −0.3                           |
| **Total**          | **3.7**                        |

The shares add up to the difference exactly. They say that head 5.1 and one MLP did most of the pushing. They do not say why those parts did so, and they miss anything routed through a later layer, which is why the next tools exist.

## Common mistakes

- **Reading a probe as proof of use.** Accuracy shows the information is there, not that the model uses it.
- **Skipping the control task.** Without shuffled labels, a high probe score may be the probe's own capacity.
- **Patching with prompts of different lengths.** Positions no longer line up.
- **Steering with a vector that is too strong**, then reporting the gibberish as a finding.
- **Letting the sparse autoencoder's decoder norm drift**, so the sparsity penalty is meaningless.
- **Treating a feature's label as established** after reading a few top examples.

## In real systems

Interpretability work runs on a small set of tools: TransformerLens and nnsight give hooks to read and edit activations, and the same ideas are used on production-size models. Sparse autoencoders were scaled from small models to large ones in published work from Anthropic and OpenAI. Steering and patching also have practical uses outside research, such as finding which layer to edit when a model has learned a wrong fact.

## Check yourself

1. Why must attribution use the final norm's scale $s$ as a fixed number?
2. A probe reaches 95% and ablating the direction changes nothing. What follows?
3. Clean metric 3.0, corrupted $-1.0$, patched 2.0. Recovery?
4. Why is the $L_1$ term weakened if decoder norms are unconstrained?
5. Why can attribution patching report zero for a site that matters?

<details class="answers">
<summary>Show answers</summary>

1. The norm is not linear. Holding $s$ at its actual value for this input makes the decomposition exact.
2. The information is present but, as far as this test shows, not used for this behaviour.
3. $(2.0 + 1.0)/(3.0 + 1.0) = 0.75$.
4. The same reconstruction can use smaller $f$ with larger decoder rows, so the penalty falls without any more sparsity.
5. The gradient at the corrupted point can be near zero, for example in a saturated softmax, although the full change in activation moves the output a lot.

</details>
