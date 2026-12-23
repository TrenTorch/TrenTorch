# Architecture History and Transformers

## Dropout and small kernels

AlexNet (2012) is a deeper version of LeNet's pattern: convolution, pooling, then fully connected layers. Two changes made it train well. It used ReLU instead of sigmoid, and it used **dropout** in the large fully connected layers.

Dropout zeroes each unit with probability $p$ during training. The survivors are scaled by $1/(1-p)$, so the expected output stays the same. With $p = 0.5$, a surviving unit is multiplied by 2. At test time dropout is switched off.

VGG made a simpler point. Two stacked 3 by 3 convolutions see the same 5 by 5 area as one 5 by 5 convolution. They have a ReLU between them, and they use $18C^2$ weights instead of $25C^2$. Three 3 by 3 layers match a 7 by 7 receptive field with $27C^2$ weights instead of $49C^2$.

_Practice:_ [Note: AlexNet: Dropout, and What Actually Changed from LeNet](problem:vision-history-alexnet-dropout)

_Practice:_ [VGG: Stacking Small 3x3 Convolutions](problem:vision-history-vgg-stack)

## Concatenation and compound scaling

A residual connection adds the input to the output. **DenseNet** concatenates instead. Each layer sees every earlier feature map unchanged. Take 8 input channels, a growth rate of 4 new channels per layer, and 3 layers. The block output has $8 + 3 \times 4 = 20$ channels.

**EfficientNet** scales depth, width and resolution together. With multipliers $\alpha = 1.2$, $\beta = 1.1$, $\gamma = 1.15$ and a compound coefficient $\phi$, the multipliers are $\alpha^{\phi}$, $\beta^{\phi}$ and $\gamma^{\phi}$. At $\phi = 2$ they are about $1.44$, $1.21$ and $1.32$. The constants satisfy $\alpha\beta^2\gamma^2 \approx 1.92$, close to 2. Each unit of $\phi$ roughly doubles compute.

_Practice:_ [DenseNet: Concatenating Every Previous Layer's Output](problem:vision-history-densenet-block)

_Practice:_ [Note: EfficientNet: Compound Scaling](problem:vision-history-efficientnet-compound-scaling)

## Seeing wider

A **dilated** (atrous) convolution spreads its taps apart. A 3 by 3 kernel with dilation 2 covers a 5 by 5 area. With dilation 4 it covers 9 by 9. It still has 9 weights. Segmentation networks use this to see large context without downsampling.

A **feature pyramid** merges a coarse, semantic map into a fine, detailed one. The coarse map is upsampled 2 times and added to a 1 by 1 projection of the fine map. **Inception** runs several kernel sizes in parallel and concatenates their outputs. With branches of 64, 128, 32 and 32 channels, the output has 256 channels.

**Network in Network** replaces large fully connected heads. Its final layer makes one map per class. Global average pooling turns each map into one number. Values $[1, 3, 5, 7]$ average to 4.

_Practice:_ [Dilated Convolution](problem:vision-history-dilated-conv)

_Practice:_ [Note: Feature Pyramids: Combining Multiple Resolutions](problem:vision-history-feature-pyramid-merge)

_Practice:_ [Inception Module](problem:vision-inception-module)

_Practice:_ [Network in Network & Global Pooling](problem:vision-network-in-network)

## Vision Transformers

A Vision Transformer (ViT) treats an image as a sequence. It cuts the image into square patches. A 224 by 224 image with 16 by 16 patches gives $14 \times 14 = 196$ patches. Each patch flattens to $3 \times 16 \times 16 = 768$ values.

A learned linear map embeds each patch into the model width. With width 768 that map has $768 \times 768 + 768 = 590{,}592$ parameters. A learned **class token** is added at the front. A learned position embedding is added to every position. The sequence has $197$ positions, so the position table has $197 \times 768 = 151{,}296$ values. Without position embeddings, attention could not tell patches apart by location.

The transformer block is unchanged from language models. The classification head reads only the class token's output and maps it to class scores.

_Practice:_ [Patchify an Image into Fixed-Size Patches](problem:vision-vit-patchify)

_Practice:_ [Patch Embedding](problem:vision-vit-patch-embedding)

_Practice:_ [Class Token + Position Embedding](problem:vision-vit-cls-position-embedding)

_Practice:_ [Feed Through the Transformer Block, Unmodified](problem:vision-vit-encoder-block)

_Practice:_ [Classification Head](problem:vision-vit-classification-head)

## Contrastive and metric losses

**Triplet loss** uses an anchor, a positive (same class) and a negative (different class). It asks the negative to sit farther away than the positive by a margin: $\max(0, d_{\text{pos}} - d_{\text{neg}} + m)$. With margin 1, distances $d_{\text{pos}} = 1$ and $d_{\text{neg}} = 3$ give loss 0. If $d_{\text{neg}} = 1.5$, the loss is 0.5. Most random triplets are easy and give no gradient, so training picks hard ones.

**InfoNCE** (used by CLIP) scores every image against every caption in a batch. The correct caption for image $i$ is the one on the diagonal. A cross-entropy loss runs in both directions and the two results are averaged. Its scores are cosine similarities divided by a temperature, often 0.07.

_Practice:_ [Stretch: Triplet Loss (Metric/Representation Learning)](problem:vision-vit-triplet-loss)

_Practice:_ [Stretch: InfoNCE Loss (CLIP-Style Contrastive Training)](problem:vision-vit-info-nce)

## Style transfer and fine-tuning

**Style transfer** optimizes the pixels of an image, with the network frozen. The **Gram matrix** $FF^{\top}$ records which channels fire together, with position summed away. Take $F = [[1, 2, 0], [0, 1, 1]]$, two channels over three positions. Then $FF^{\top} = [[5, 2], [2, 2]]$. Content loss compares feature maps. Style loss compares Gram matrices. **Total variation** penalizes differences between neighbouring pixels. For $[[0, 1], [1, 0]]$ the average absolute difference is 1 in each direction, so TV is 1.

For transfer learning, three tools control how a pretrained model changes:

- **Freezing** stops updates to early layers. For example, freezing the embedding and first blocks leaves only the top trainable.
- **Layer-wise learning-rate decay** gives each layer a rate $\eta_{\ell} = \eta_{\text{base}} d^{L + 1 - \ell}$. With $\eta_{\text{base}} = 0.001$, $d = 0.75$ and $L = 3$, the top layer uses $0.001$ and the embedding uses $0.001 \times 0.75^4 \approx 0.000316$.
- **Weight transfer** copies tensors whose name and shape both match. A 10-class head does not match a 1000-class head, so it stays at its fresh initialization. Log what was skipped, or a run silently starts from scratch.

_Practice:_ [Gram Matrix & Style](problem:vision-gram-matrix)

_Practice:_ [Content & Style Losses](problem:vision-content-style-loss)

_Practice:_ [Total Variation Regularization](problem:vision-total-variation)

_Practice:_ [Layer-wise Learning Rate Decay](problem:vision-layerwise-lr-decay)

_Practice:_ [Layer Freezing](problem:vision-freeze-by-depth)

_Practice:_ [Pretrained Weight Transfer](problem:vision-transfer-weights)

## Common mistakes

- **Assuming dropout runs at test time.** Use `model.eval()`. Dropout is only active during training.
- **Mixing up receptive field and parameters.** Dilation grows the receptive field without adding weights.
- **Forgetting the class token.** A ViT classifier reads position 0, not an average over all patches, unless the recipe says so.
- **Using the wrong sequence length for position embeddings.** It must be patches plus one for the class token.
- **Loading pretrained weights without checking the skipped keys.** A renamed layer is silently left at random values.

## Check yourself

1. Two stacked 3 by 3 convolutions and one 5 by 5 convolution: which has fewer weights per channel pair, and by how much?
2. DenseNet gets 6 input channels, growth rate 8, and 4 layers. How many output channels does the block have?
3. A 3 by 3 kernel with dilation 4. What is its effective size?
4. A 96 by 96 image with 16 by 16 patches. How many patch tokens are there, including the class token?
5. What is the layer-wise learning rate of the top layer when the base is $0.002$?

<details class="answers">
<summary>Show answers</summary>

1. Two 3 by 3 layers use $18C^2$ and one 5 by 5 uses $25C^2$. The stacked version has 7 fewer weights per $C^2$.
2. $6 + 4 \times 8 = 38$ channels.
3. $(3 - 1) \times 4 + 1 = 9$, so a 9 by 9 area.
4. $(96/16)^2 = 36$ patches, plus 1 class token, gives 37 tokens.
5. The top layer gets the base rate, $0.002$.

</details>
