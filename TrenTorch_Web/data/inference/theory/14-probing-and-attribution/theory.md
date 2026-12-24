# Probing & Attribution

## The residual stream

Each block in a transformer **adds** its output to a running vector, the residual stream:

$$h_\ell = h_{\ell-1} + \text{Attn}_\ell(\text{Norm}(h_{\ell-1})), \qquad h_\ell \leftarrow h_\ell + \text{MLP}_\ell(\text{Norm}(h_\ell))$$

::figure residual | The final state is the embedding plus every block's contribution.

So the final state is a plain sum of terms, and the unembedding is linear. Those two facts support every method below. The methods answer different questions: what is represented, and what is used.

Unrolling the sum makes the picture concrete. With $L$ layers, the final state is $h_L = e + \sum_{\ell} (a_\ell + m_\ell)$, where $e$ is the token embedding and $a_\ell$, $m_\ell$ are the outputs of attention and the MLP in layer $\ell$. An attention output is itself a sum over heads, $a_\ell = \sum_j z_{\ell j} W_O^{\ell j}$. So for Llama 3 8B (32 layers, 32 heads) the final state at one position is a sum of $1 + 32 \times 33 = 1{,}057$ named pieces: one embedding, 32 MLPs and 1,024 heads. Each piece is a vector of 4,096 numbers that you can inspect, copy or replace.

Two consequences matter in practice. First, a layer reads what earlier layers wrote, so information can sit in the stream long before it is used. Second, all layers share one coordinate system, which is why the same readout can be tried at any depth.

## Logit lens

Apply the final normalisation and $W_U$ to the residual after **each** layer, as if the model stopped there:

$$\text{lens}_\ell = \text{RMSNorm}(h_\ell)\, W_U$$

Track the rank of the correct token by layer. It is typically poor in early layers and improves sharply somewhere in the middle or late stack. The lens assumes intermediate states live in the same basis as the final one. When early layers look like noise, that may be a limit of the lens and not an absence of information. The tuned lens learns a small per-layer map to correct for this.

::figure logit-lens-schematic | Schematic, not measured. The rank of the correct token is usually far from 1 in early layers and approaches 1 late; the tuned lens corrects for the change of basis and is ahead in the early layers.

### What it costs

For Llama 3 8B, $W_U$ is $4096 \times 128{,}256 = 525$ million numbers, 1.05 GB in BF16. One lens readout costs $2 \times 525 \times 10^6 = 1.05$ GFLOP per position. Doing it after all 32 layers costs 33.6 GFLOP per position, which is 2.1 times the model's own forward pass (16.06 GFLOP). So apply the lens only at the positions you care about, usually the last. A tuned lens with a $4096 \times 4096$ matrix per layer adds 16.8 million parameters per layer, 537 million over 32 layers.

When you use Hugging Face `output_hidden_states=True`, check whether the last entry already has the final norm applied. In current Transformers releases the last entry is replaced by `last_hidden_state`, which comes after the final norm, so for Llama normalising it a second time is a bug. Check this against the version you run.

_Practice:_ [Logit Lens](problem:lm-logit-lens)

## Linear probes

Freeze the model, collect $h_\ell$ for labelled examples, and fit a logistic regression with an $L_2$ penalty. High held-out accuracy means the property can be read linearly at that layer.

It does **not** mean the model uses it. In 4,096 dimensions with a few hundred examples a linear classifier can fit almost any labelling, so compare against a control with shuffled labels, and only trust accuracy that the control cannot match.

You can see the capacity problem with random numbers. This script builds 100 training and 100 test points in 512 dimensions and fits a ridge classifier (least squares on $\pm 1$ labels, a quick stand-in for logistic regression):

```python
import numpy as np

rng = np.random.default_rng(0)
n, d = 100, 512
X = rng.normal(size=(2 * n, d))
y_rand = rng.integers(0, 2, size=2 * n)

def probe(Xa, ya, Xb, yb, lam):
    w = np.linalg.solve(Xa.T @ Xa + lam * np.eye(d), Xa.T @ (2 * ya - 1))
    acc = lambda A, b: round(float((((A @ w) > 0) == b).mean()), 2)
    return acc(Xa, ya), acc(Xb, yb)         # train accuracy, test accuracy

print(probe(X[:n], y_rand[:n], X[n:], y_rand[n:], 1e-3))   # pure noise labels

u = rng.normal(size=d); u /= np.linalg.norm(u)
y = rng.integers(0, 2, size=2 * n)
X2 = X + np.outer(2 * y - 1, u) * 1.5                      # plant one real direction
print(probe(X2[:n], y[:n], X2[n:], y[n:], 10))             # real signal
yp = rng.permutation(y)
print(probe(X2[:n], yp[:n], X2[n:], yp[n:], 10))           # shuffled control
```

It prints `(1.0, 0.49)`, `(1.0, 0.86)` and `(1.0, 0.51)`. The probe reaches 100 percent on the training points every time, even on pure noise, because 512 weights can fit 100 labels. Only the test column tells the truth: 0.49 on noise, 0.86 on the planted signal, 0.51 with shuffled labels. Hewitt and Liang call the gap between the real task and a control task **selectivity**. Their control task gives each word type a random output, which tests whether the probe can memorise, as opposed to read, the representation. They also report that the choice of regulariser matters: dropout did not improve the selectivity of their MLP probes, while other forms of regularisation did.

::figure probe-accuracy | Train accuracy is 1.00 for all three probe runs, even on noise labels. Only test accuracy tells them apart: 0.49 for noise, 0.86 for the planted signal and 0.51 for the shuffled control.

_Practice:_ [Linear Probes](problem:lm-linear-probe)

## Direct logit attribution

Why did the model prefer token $a$ to token $b$? Because the final state is a sum $h_L = \sum_c x_c$ and the RMSNorm divides it all by one number $s$:

$$\text{logit}_a - \text{logit}_b = \sum_c \frac{x_c^\top (u_a - u_b)}{s}$$

where $u_a$ is token $a$'s unembedding column, with the norm's gain folded in. Each component gets a signed share, and the shares add up exactly to the logit difference. Verify that sum in code: it catches nearly every bug.

### Derivation

RMSNorm computes $y = g \odot h / s$ with $s = \sqrt{\operatorname{mean}(h^2) + \epsilon}$ and a learned gain $g$. The logit of token $a$ is $w_a^\top y$, where $w_a$ is its column of $W_U$. Then

$$\text{logit}_a - \text{logit}_b = (w_a - w_b)^\top \frac{g \odot h}{s} = \frac{1}{s}\,(g \odot (w_a - w_b))^\top \sum_c x_c = \sum_c \frac{x_c^\top u}{s}, \quad u = g \odot (w_a - w_b).$$

The only step that is not linear is the division by $s$, and $s$ is one scalar for this input. Treat it as a constant and the rest is a dot product, so it splits over components. For LayerNorm (GPT-2) each component must also be centred, because the norm subtracts the mean.

### A worked example

Suppose the model prefers " Paris" to " Rome" by a logit difference of 3.7. Splitting the final residual stream into its parts gives:

| Component          | Contribution to the difference |
| ------------------ | ------------------------------ |
| Token embedding    | +0.5                           |
| Attention head 5.1 | +2.1                           |
| MLP in layer 3     | +1.4                           |
| All other parts    | −0.3                           |
| **Total**          | **3.7**                        |

The shares add up to the difference exactly. They say that head 5.1 and one MLP did most of the pushing. They do not say why those parts did so.

::figure dla-bars | Direct logit attribution for one readout direction. Each bar is one component's signed share, and the shares add up to the logit difference of +2.80. Removing attn 2 (right) removes exactly its +1.90 and leaves +0.90.

"Direct" is the limit. A head that writes something a later MLP reads and amplifies gets no credit here for that route.

### Checking it in code

A toy model with 6 components, width 16 and 50 tokens, built to follow the formula:

```python
import numpy as np

rng = np.random.default_rng(0)
d, V = 16, 50
parts = rng.normal(size=(6, d))             # embed, attn0, mlp0, attn1, mlp1, attn2
h = parts.sum(0)
s = np.sqrt((h ** 2).mean() + 1e-6)         # RMSNorm scale for this input
g = rng.normal(size=d) * 0.5 + 1            # norm gain
WU = rng.normal(size=(d, V)) / np.sqrt(d)
a, b = 7, 12

logits = (h / s * g) @ WU
u = g * (WU[:, a] - WU[:, b])
shares = parts @ u / s
print(np.round(shares, 3))
print(round(logits[a] - logits[b], 4), round(shares.sum(), 4))

abl = parts.copy(); abl[1] = 0              # really remove attn0 and rerun
h2 = abl.sum(0); s2 = np.sqrt((h2 ** 2).mean() + 1e-6)
l2 = (h2 / s2 * g) @ WU
print(round(l2[a] - l2[b], 4), round(shares.sum() - shares[1], 4))
```

It prints the shares `[-0.201  0.082  0.4    0.43  -0.514  0.371]`, then `0.5691 0.5691`: the shares sum to the logit difference. The last line prints `0.4806 0.487`. Removing attn0 for real and re-running gives 0.4806, while subtracting its share gives 0.487. They differ because deleting a component changes $s$. Attribution with a fixed $s$ is exact. Predicting an ablation from it is only approximate.

_Practice:_ [Direct Logit Attribution](problem:lm-direct-logit-attribution)

## Steering vectors

Collect activations on contrasting inputs and take the difference of the means:

$$v = \frac{\bar h_+ - \bar h_-}{\lVert \bar h_+ - \bar h_- \rVert}, \qquad h' = h + \alpha v$$

Adding $\alpha v$ during generation pushes behaviour along that direction without changing any weight. Normalising $v$ makes $\alpha$ mean the same thing across concepts. It still has to be judged against the typical norm of $h$ at that layer: too small does nothing, too large produces gibberish. Choose the layer and $\alpha$ on held-out prompts, and check what else changed.

To judge $\alpha$, divide by the norm. If the residual norm at your chosen layer is 64 (an example value, measure yours), then $\alpha = 4$ moves the state by 6 percent of its length, $\alpha = 16$ by 25 percent, and $\alpha = 64$ replaces about as much as the state already holds. A sweep that doubles $\alpha$ each time, from a few percent up to the full norm, shows where the effect starts and where the text breaks. Try layers across the stack and compare: the best layer depends on the concept and the model, so choose it on held-out prompts.

The vector is a difference of means, so it is only as good as the contrast. If the positive and negative prompts also differ in length or topic, the vector will carry those differences too. Match the prompts in everything except the concept.

_Practice:_ [Steering Vectors](problem:lm-steering-vectors)

## Activation patching

Probing shows what is represented. Intervention tests what is **used**. Run a **clean** prompt and a **corrupted** one that differs in the fact of interest. Then copy one activation from the clean run into the corrupted run and measure how much of the behaviour returns:

$$\text{recovery} = \frac{m_{\text{patched}} - m_{\text{corrupt}}}{m_{\text{clean}} - m_{\text{corrupt}}}$$

::figure patching | One activation is transplanted and everything downstream is recomputed.

Recovery near 1 means that activation carries the difference. Near 0 means it does not. Values below 0 or above 1 are possible and informative. Sweeping over layers and token positions gives a map of where the information travels.

The two prompts must have the same token length, or positions do not correspond.

### Choosing the metric and the direction

With clean metric 3.0 and corrupted $-1.0$, a patched value of 2.0 gives $(2.0 + 1.0)/(3.0 + 1.0) = 0.75$. A patched value of $-2.0$ gives $-0.25$: the patch made things worse than the corrupted run. A patched value of 3.6 gives 1.15: more than the clean run, which can happen when the patch also removes something that was suppressing the answer.

Use a **logit difference** between the right and wrong answer as $m$, not a probability. A probability near 0 or 1 barely moves even when the logits change a lot, so it hides partial effects.

There are two directions. **Denoising** patches clean activations into the corrupted run and asks which sites are enough to restore the behaviour. **Noising** patches corrupted activations into the clean run and asks which sites are needed to keep it. They can disagree. If two paths each carry the answer, no single site is needed (noising shows little), yet each is enough alone (denoising shows a lot).

### What a sweep costs

Every site is one forward pass. Patching the residual stream at 32 layers and 15 token positions is $32 \times 15 = 480$ passes. Patching every head output at every position is $32 \times 32 \times 15 = 15{,}360$. Zeroing an activation, instead of copying it from a counterfactual run, creates values the model never saw in training, so results with zero ablation are harder to trust than with a clean-versus-corrupt pair.

_Practice:_ [Activation Patching](problem:lm-activation-patching)

## Sparse autoencoders

Single neurons often respond to several unrelated things. One explanation is **superposition**: a model represents more features than it has dimensions, as overlapping directions, which works because few are active at once.

A **sparse autoencoder** looks for those directions with a wider, mostly-zero code:

$$f = \text{ReLU}\big((x - b_d)W_e + b_e\big), \qquad \hat x = f W_d + b_d$$

$$\mathcal{L} = \mathbb{E}\,\lVert x - \hat x \rVert_2^2 + \lambda\, \mathbb{E}\,\lVert f \rVert_1$$

The reconstruction term keeps the code faithful. The $L_1$ term keeps it sparse. Raising $\lambda$ trades reconstruction for sparsity, and it also shrinks the surviving activations toward zero. Keep decoder rows at unit norm, otherwise the model can cheat the penalty by shrinking $f$ and growing $W_d$. A learned feature is a hypothesis: confirm its meaning by reading what activates it and by intervening on it. Sparse autoencoders have been scaled from small models to large ones: Anthropic's Scaling Monosemanticity (2024) trained them on Claude 3 Sonnet, and Gao et al. at OpenAI studied how they scale.

### Why the penalty shrinks, and why decoder norms matter

Take one feature whose true activation is 3.0, with a unit-norm decoder row. The loss for its code value $f$ is $(3 - f)^2 + \lambda f$. Setting the derivative to zero, $-2(3 - f) + \lambda = 0$, gives $f = 3 - \lambda/2$. With $\lambda = 1$ the code is 2.5, a 17 percent shrink. With $\lambda = 2$ it is 2.0, a 33 percent shrink. The penalty always pulls values down, and the decoder has to over-compensate.

Now free the decoder norm. Multiply a decoder row by 2 and divide its code by 2. The output $\hat x$ is unchanged and the $L_1$ term halves. The optimiser will do this until the penalty is meaningless, so the rows must be fixed at unit norm, or the penalty must be weighted by the row norm.

### How big is one

For Llama 3 8B the residual width is 4,096. An 8 times wider dictionary has 32,768 latents and $2 \times 4096 \times 32768 + 4096 + 32768 = 268$ million parameters, 1.07 GB in FP32. At 16 times, 65,536 latents and 537 million parameters. Training data is large too: one billion token activations of width 4,096 in BF16 is 8.2 TB, so training streams activations from the model instead of storing them.

_Practice:_ [Sparse Autoencoders](problem:lm-sparse-autoencoder)

### Judging a sparse autoencoder

Reconstruction error alone does not show that the dictionary preserved what the model uses. Report three numbers:

- **$L_0$**: the average number of active features per input. This is the sparsity you actually got.
- **Loss recovered**: substitute $\hat x$ for $x$ inside the model and see how much of the language-modelling loss survives, compared with zeroing the activation.
- **Dead features**: the fraction that never fire, which is wasted dictionary capacity.

For example, if the model's loss is 3.0, zeroing the activation raises it to 3.5, and the autoencoder gives 3.2, then 60 percent of the damage is repaired: $(3.5 - 3.2)/(3.5 - 3.0) = 0.6$. With 32,768 features and $L_0 = 64$, a typical feature fires on 0.2 percent of inputs.

TopK autoencoders replace the $L_1$ penalty by keeping exactly the $k$ largest activations. That fixes $L_0$ directly and avoids the shrinkage that $L_1$ causes.

Even a good dictionary is one decomposition among several. Different seeds and widths give different features, and widening it tends to split one feature into several narrower ones. Treat a feature as a useful handle, not as the unit the model itself computes with.

## Attribution patching: patching at scale

Patching one activation at a time costs one forward pass per site, and there can be millions of sites. A first-order Taylor expansion estimates all of them at once:

$$\Delta m(a) \approx (a_{\text{clean}} - a_{\text{corrupt}})^\top \nabla_a m \,\Big|_{\text{corrupt}}$$

Two forward passes and one backward pass give every estimate. A backward pass costs about twice a forward pass (a standard rule for training is 6 FLOPs per parameter per token, 2 of them forward), so the total is about 4 forward passes. Against the 15,360-pass head sweep above, that is roughly 3,840 times less work. It is accurate where the metric is close to linear between the two activations, and poor where it is not: saturated softmax attention is the usual offender, because the local gradient is near zero even though the full swap has a large effect. Use it to shortlist sites, then patch those exactly.

Here is the failure with numbers. One query attends to two tokens with scores $(10, 0)$ in the corrupted run, so the weight on the second token is $m = 4.5 \times 10^{-5}$. In the clean run the scores are $(0, 10)$ and $m = 0.99995$. The true effect of the swap is 0.9999. The gradient of $m$ with respect to the scores at the corrupted point is $\pm 4.5 \times 10^{-5}$, and the score change is $(-10, +10)$, so the first-order estimate is 0.0009. It is wrong by a factor of 1,100, because the softmax is flat there and the change is large.

::figure attribution-vs-exact | Toy sites, each a two-token softmax attention, computed from the chapter's formula. Most estimates land near the exact patching effect (dashed diagonal); the red saturated sites have exact effects of 0.81 or more but estimates of at most 0.10, and the worked case is 0.9999 exact against 0.0009 estimated.

## Which tool answers which question

Each method answers one question, and each has a blind spot.

| Question                                   | Method                   | Cost                                            | What it cannot tell you                               |
| ------------------------------------------ | ------------------------ | ----------------------------------------------- | ----------------------------------------------------- |
| What does the model predict at this depth? | Logit lens               | One matrix multiply per layer                   | Whether early layers hold the answer in another basis |
| Is a property linearly readable here?      | Linear probe             | Cache activations, fit a classifier             | Whether the model uses it                             |
| Which parts push this logit directly?      | Direct logit attribution | One forward pass                                | Indirect routes through later layers                  |
| Which site is used for this behaviour?     | Activation patching      | One pass per site                               | Anything outside your clean and corrupt pair          |
| Which sites are probably used?             | Attribution patching     | About four passes in total                      | Sites with saturated gradients                        |
| What are the units of the representation?  | Sparse autoencoder       | Training run, then reading features             | Whether the features are the model's own              |
| Can I move the behaviour?                  | Steering vector          | Two sets of activations and a sweep of $\alpha$ | Why it works                                          |

A typical study goes in this order. Use a lens or direct attribution to find the late layers that write the answer. Use attribution patching to shortlist earlier sites. Confirm the short list with exact patching. Then use probes or an autoencoder to ask what those sites hold, and a steering vector to test whether you can move it.

## Running these on a real model

All of these need two things: reading the activations, and writing replacements back into a running forward pass. PyTorch gives you both through hooks (`register_forward_hook` on any module). Libraries wrap them. TransformerLens has `run_with_cache` to store every activation and `run_with_hooks` to edit them, and names the hook points like `blocks.5.hook_resid_post`. Its model class changed: from version 4.0 you load a model with `TransformerBridge.boot_transformers(...)`, while earlier versions used `HookedTransformer.from_pretrained(...)`. nnsight lets you write the intervention inside a `with model.trace(...)` block. SAELens trains and loads sparse autoencoders. Library names change between versions, so check each library's current documentation before relying on one.

Memory sets the limits. Caching the residual stream after every layer for a 1,000-token prompt on Llama 3 8B is $33 \times 1000 \times 4096 \times 2 = 0.27$ GB in BF16. Caching every attention pattern is $32 \times 32 \times 1000^2 \times 2 = 2.05$ GB, and grows with the square of the length, so cache only what you use.

Practical rules that save time. Use the same token length for clean and corrupted prompts and check it in code. Check that the model gets the clean prompt right before you patch anything. Fix the norm scale when decomposing, as in the worked example. Run every experiment on many prompt pairs, not one, because a result from one pair is an anecdote. Steering and patching also have uses outside research, such as finding which layer to edit when a model has learned a wrong fact.

## Common mistakes

- **Reading a probe as proof of use.** Accuracy shows the information is there, not that the model uses it. Fix: patch or ablate along the probe direction and see if behaviour changes.
- **Skipping the control task.** Without shuffled labels, a high probe score may be the probe's own capacity. Fix: always report the control and the held-out gap.
- **Patching with prompts of different lengths.** Positions no longer line up. Fix: assert equal token counts.
- **Steering with a vector that is too strong**, then reporting the gibberish as a finding. Fix: sweep $\alpha$ against the residual norm and read the text at each step.
- **Letting the sparse autoencoder's decoder norm drift**, so the sparsity penalty is meaningless. Fix: renormalise the rows each step.
- **Treating a feature's label as established** after reading a few top examples. Fix: read random activations across strengths and test by intervening.
- **Measuring patching in probability.** Near 0 or 1 the probability hides large logit changes. Fix: use the logit difference.
- **Predicting an ablation by subtracting a component's attribution.** The norm scale changes when you delete a part (0.4806 against 0.487 in the toy). Fix: rerun the model with the part removed.

## Check yourself

1. Why must attribution use the final norm's scale $s$ as a fixed number?
2. A probe reaches 95% and ablating the direction changes nothing. What follows?
3. Clean metric 3.0, corrupted $-1.0$, patched 2.0. Recovery?
4. Why is the $L_1$ term weakened if decoder norms are unconstrained?
5. Why can attribution patching report zero for a site that matters?
6. A model's logit difference is split into shares 1.2, −0.4, 2.5 and 0.1. What is the difference, and what remains if the 2.5 component is removed with $s$ held fixed?
7. Clean metric 5.0, corrupted 1.0, patched 4.2. Recovery? What if the patched value is 0.2?
8. Residual width 4,096, sparse autoencoder 16 times wider. How many latents, and about how many parameters?
9. A model has 24 layers and a prompt of 12 tokens. How many forward passes does a residual-stream sweep need?
10. The residual norm is 64. What fraction of it does $\alpha = 8$ add?

<details class="answers">
<summary>Show answers</summary>

1. The norm is not linear. Holding $s$ at its actual value for this input makes the decomposition exact.
2. The information is present but, as far as this test shows, not used for this behaviour.
3. $(2.0 + 1.0)/(3.0 + 1.0) = 0.75$.
4. The same reconstruction can use smaller $f$ with larger decoder rows, so the penalty falls without any more sparsity.
5. The gradient at the corrupted point can be near zero, for example in a saturated softmax, although the full change in activation moves the output a lot.
6. $1.2 - 0.4 + 2.5 + 0.1 = 3.4$. Without the 2.5 component: $3.4 - 2.5 = 0.9$.
7. $(4.2 - 1.0)/(5.0 - 1.0) = 0.8$. For 0.2: $(0.2 - 1.0)/4.0 = -0.2$, worse than the corrupted run.
8. $16 \times 4096 = 65{,}536$ latents. Parameters: $2 \times 4096 \times 65536 + 4096 + 65536 = 536{,}940{,}544$, about 537 million.
9. $24 \times 12 = 288$.
10. $8/64 = 0.125$, or 12.5 percent.

</details>

## Going deeper

- **Elhage et al., A Mathematical Framework for Transformer Circuits (2021).** The residual stream as a sum of component outputs. Extends the residual stream and direct logit attribution sections.
- **nostalgebraist, Interpreting GPT: the logit lens (2020).** The original post, with worked examples on GPT-2. Extends the logit lens section.
- **Belrose et al., Eliciting Latent Predictions from Transformers with the Tuned Lens (2023).** Why the plain lens fails in early layers and how a learned map fixes it. Extends the cost and tuned lens part of the logit lens section.
- **Hewitt and Liang, Designing and Interpreting Probes with Control Tasks (2019).** Selectivity and control tasks. Extends the linear probes section.
- **Meng et al., Locating and Editing Factual Associations in GPT (2022).** Causal tracing, an influential early use of activation patching. Extends the activation patching section.
- **Turner et al., Activation Addition (2023).** Steering by adding a difference of activations. Extends the steering vectors section.
- **Bricken et al., Towards Monosemanticity (2023).** A full sparse autoencoder study on a small model, with feature analysis. Extends the sparse autoencoders section.
- **Elhage et al., Toy Models of Superposition (2022).** Why a model can store more features than it has dimensions. Extends the start of the sparse autoencoders section.
- **Gao et al., Scaling and Evaluating Sparse Autoencoders (2024).** TopK autoencoders, which set $L_0$ directly and avoid $L_1$ shrinkage, plus ways to evaluate a dictionary. Extends "Judging a sparse autoencoder".
- **Nanda, Attribution Patching.** The method, its accuracy and where it fails. Extends the attribution patching section.
- **TransformerLens documentation.** The library for loading a model, caching activations and editing them with hooks. Extends "Running these on a real model".
- **SAELens documentation.** Training, loading and analysing sparse autoencoders. Extends "Running these on a real model" and the sparse autoencoder sections.
