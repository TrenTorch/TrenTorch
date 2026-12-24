# Generative Models

A **generative model** learns the pattern of its training data well enough to make new examples that look like it. This chapter covers four designs. A variational autoencoder learns a smooth hidden space. A GAN learns by playing a game against a critic. VQ-VAE learns a set of discrete codes. MaskGIT fills in hidden tokens over several rounds. Each one has a loss that the code must match exactly.

## The variational autoencoder and its loss

An **autoencoder** has an encoder that compresses an input $x$ into a short code $z$, and a decoder that rebuilds $x$ from $z$. A **variational autoencoder (VAE)** makes the code a distribution. The encoder outputs a mean $\mu$ and a log-variance $\log \sigma^2$ for each latent dimension. A sample $z$ is drawn from that Gaussian.

The loss has two parts. The reconstruction term measures how well the decoder rebuilds $x$. The KL term pulls the code distribution toward a standard normal $\mathcal{N}(0, I)$. For a diagonal Gaussian the KL has a closed form:

$$D_{KL} = -\frac{1}{2}\sum_j \left(1 + \log\sigma_j^2 - \mu_j^2 - \sigma_j^2\right)$$

Take one latent dimension with $\mu = 0.5$ and $\log\sigma^2 = 0$, so $\sigma^2 = 1$. The KL is $-\frac{1}{2}(1 + 0 - 0.25 - 1) = 0.125$. Now take one input value $x = 1$ and a reconstruction of 0.8. The mean squared error is $0.04$. The total loss is $0.04 + 0.125 = 0.165$.

The KL term keeps the code space smooth. Without it, the encoder could place each input at a far-apart point and memorize them. With it, nearby codes decode to similar outputs, so sampling from $\mathcal{N}(0, I)$ and decoding gives new examples.

The code below computes the same numbers with NumPy:

```python
import numpy as np

mu = np.array([0.5])
logvar = np.array([0.0])
kl = -0.5 * np.sum(1 + logvar - mu**2 - np.exp(logvar))
rec = np.mean((np.array([0.8]) - np.array([1.0]))**2)
print(kl, rec, rec + kl)                 # 0.125 0.04 0.165
```

_Practice:_ [Variational Autoencoder](problem:dl-generative-vae)

## GANs: a generator against a discriminator

A **generative adversarial network (GAN)** has two networks. The generator $G$ turns random noise $z$ into a fake sample. The discriminator $D$ outputs a logit for whether a sample is real. The discriminator learns to tell real from fake. The generator learns to fool it.

Both networks use binary cross-entropy on logits. For a logit $s$ and a target label $y$, $\text{BCE}(s, 1) = \log(1 + e^{-s})$ and $\text{BCE}(s, 0) = \log(1 + e^{s})$. Take a real logit of 2.0 and a fake logit of $-1.0$. The discriminator loss is $\text{BCE}(2, 1) + \text{BCE}(-1, 0) = 0.1269 + 0.3133 = 0.4402$. The generator uses the non-saturating form $-\log D(G(z))$, which is $\text{BCE}(-1, 1) = 1.3133$ here. The generator loss is large because the discriminator is confident the sample is fake. That large gradient is why this form trains better than the original minimax form early on.

GAN training is unstable. The two losses can oscillate, and the generator can collapse onto a few outputs. Good results need careful learning rates and architecture choices.

_Practice:_ [Generative Adversarial Network](problem:dl-generative-gan)

## VQ-VAE: discrete codes from a codebook

**VQ-VAE** replaces the Gaussian code with a choice from a finite **codebook** of vectors. The encoder output $z_e$ is snapped to its nearest codebook vector $e$. The discrete choice makes the code a list of integers, which later models can predict well.

The choice step has no gradient. The loss therefore uses a **stop-gradient** $\text{sg}$, which keeps the forward value but blocks the gradient:

$$\mathcal{L} = \|x - \hat x\|^2 + \|\text{sg}[z_e] - e\|^2 + \beta \|z_e - \text{sg}[e]\|^2$$

The first term trains the decoder. The second moves the codebook vector toward the encoder output. The third, weighted by $\beta = 0.25$, keeps the encoder from drifting far from its chosen code. Take $x = 1$, $\hat x = 0.8$, $z_e = 0.5$ and $e = 0.3$. The three terms are $0.04$, $0.04$ and $0.25 \cdot 0.04 = 0.01$. The total is $0.09$. In the forward pass the stop-gradient changes nothing, so the number is the same. The difference shows only in the gradients.

_Practice:_ [Vector Quantized Variational Autoencoder](problem:dl-generative-vq-vae)

## MaskGIT: filling in hidden tokens

**MaskGIT** works on a sequence of discrete tokens, such as the codes from VQ-VAE. During training a random set of positions is masked and replaced with a special mask token. A transformer predicts the original token at every position. The loss is cross-entropy, counted only at masked positions:

$$\mathcal{L} = \frac{\sum_i m_i \cdot \text{CE}(\text{logits}_i, \text{target}_i)}{\sum_i m_i}$$

Here $m_i$ is 1 for a masked position and 0 otherwise. Take two positions, a vocabulary of three, and logits $[2, 0, 0]$ at position 0 and $[0, 1, 0]$ at position 1. Only position 1 is masked, with target 1. Its probability is $e / (e + 2) = 0.5761$, so its cross-entropy is $-\log 0.5761 = 0.5514$. Position 0 is not masked and does not count.

At generation time the model starts with every position masked. It fills in the tokens it is most sure of in the first round, then fills more in each later round. This is much faster than producing one token at a time, because each round predicts many tokens in parallel.

_Practice:_ [MaskGIT](problem:dl-generative-maskgit)

## Common mistakes

- **Dropping the KL term in a VAE.** The reconstruction alone lets the encoder spread codes apart, so samples from the prior decode to nonsense. Keep the KL term.
- **Labeling fake samples as 1 when training the discriminator.** The discriminator needs real samples labeled 1 and fake samples labeled 0. The generator's loss uses the label 1 for its fakes, which is the reverse.
- **Training the generator on the saturating loss.** It gives weak gradients when the discriminator is confident. Use the non-saturating form.
- **Removing the stop-gradient in VQ-VAE.** The encoder and codebook then receive the wrong gradients. Use the stop-gradient on both terms.
- **Averaging MaskGIT loss over all positions.** Only masked positions should count. Divide by the number of masked positions, not the sequence length.
- **Sampling the latent directly during training.** Gradients cannot pass through a random draw. Use the reparameterization $z = \mu + \sigma \epsilon$ with $\epsilon \sim \mathcal{N}(0, I)$, so the randomness sits outside the path the gradient follows.

## Check yourself

1. For $\mu = 0$ and $\log\sigma^2 = 0$, what is the KL term for one latent dimension?
2. Why does the GAN generator use $-\log D(G(z))$ instead of $\log(1 - D(G(z)))$?
3. In VQ-VAE, what does the stop-gradient change, and what does it leave the same?
4. A MaskGIT batch has 8 positions, and 3 are masked. The masked cross-entropies are 1.0, 2.0 and 0.5. What is the loss?
5. Why is a VAE's latent space useful for sampling new examples?

<details class="answers">
<summary>Show answers</summary>

1. The KL is $-\frac{1}{2}(1 + 0 - 0 - 1) = 0$. The distribution already matches $\mathcal{N}(0, 1)$.
2. Early in training the discriminator rejects fakes confidently, so $\log(1 - D(G(z)))$ has a flat, small gradient. $-\log D(G(z))$ gives a strong signal in that case.
3. It changes the gradients that reach the encoder and the codebook. It does not change the forward loss value.
4. The loss is the average over the masked positions: $(1.0 + 2.0 + 0.5) / 3 = 1.1667$.
5. The KL term pushes the codes toward $\mathcal{N}(0, I)$. Drawing a sample from that prior and decoding it then gives a plausible output.

</details>
