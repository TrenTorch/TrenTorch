# CNN Building Blocks

## Why convolution shares weights

A dense (`Linear`) layer gives every input pixel its own weight. Pixel $(0, 0)$ and pixel $(50, 50)$ never share anything. But a useful pattern, such as an edge, can appear anywhere in an image.

A **convolution** fixes this. One small **kernel** (a grid of weights) slides across the image. At each position it multiplies the patch underneath by the kernel and sums the products. One number comes out per position. The same kernel is reused everywhere, so a 3 by 3 kernel has 9 weights, not one weight per pixel.

Take a 4 by 4 image with values 1 to 16 and a 3 by 3 kernel of ones. The output is 2 by 2. Its top-left value is the sum of the top-left 3 by 3 patch: $1 + 2 + 3 + 5 + 6 + 7 + 9 + 10 + 11 = 54$. The other three values are $63$, $90$ and $99$.

Deep learning libraries compute **cross-correlation**. They do not flip the kernel. The learned weights absorb any flip anyway.

_Practice:_ [Single-Channel, Single-Filter 2D Convolution](problem:vision-conv-single-filter)

## Controlling output size

Without padding, every convolution shrinks the output. A 5 by 5 image with a 3 by 3 kernel gives $5 - 3 + 1 = 3$. **Same** padding adds a border of zeros so the output keeps the input size. This works best with odd kernel sizes, because an even kernel cannot center on one pixel.

**Stride** moves the kernel by more than one pixel. Output size becomes $\lfloor (H - k)/s \rfloor + 1$. A 7 by 7 image with a 3 by 3 kernel and stride 2 gives $\lfloor 4/2 \rfloor + 1 = 3$.

_Practice:_ [Padding: Same vs. Valid](problem:vision-conv-padding)

_Practice:_ [Stride: Skipping Positions to Downsample](problem:vision-conv-stride)

## Channels and many filters

A color image has 3 channels. A convolution gives each input channel its own kernel slice. It computes one result per channel and sums them. One output channel therefore needs $C_{\text{in}} \times k_H \times k_W$ weights.

A layer usually has many filters, each producing one output channel. The weight tensor has shape $(C_{\text{out}}, C_{\text{in}}, k_H, k_W)$. For 3 input channels, 16 filters and a 3 by 3 kernel, that is $16 \times 3 \times 9 = 432$ weights, plus 16 biases.

Real libraries do not loop over positions. They use **im2col**. Each patch becomes a row of one matrix. Each filter becomes a row of another. One matrix multiply gives all outputs. The answer is the same. Only the speed changes.

_Practice:_ [Convolution over Multi-Channel Input](problem:vision-conv-multi-channel)

_Practice:_ [Multiple Output Filters](problem:vision-conv-multi-filter)

_Practice:_ [Stretch: im2col: Turning Convolution into One Matrix Multiply](problem:vision-conv-im2col)

## Pooling

**Pooling** shrinks a feature map without learned weights. Take a 4 by 4 map and 2 by 2 windows with stride 2. Max pooling keeps the largest value in each window: $[[6, 8], [14, 16]]$. Average pooling takes the mean: $[[3.5, 5.5], [11.5, 13.5]]$.

Max keeps the strongest response. Average keeps the typical level. **Adaptive average pooling** fixes the output size instead of the window size. Global pooling to $1 \times 1$ gives one number per channel, whatever the input size. Adaptive regions can overlap when the input size is not divisible by the output size. For $H = 5$ and output $2$, the two regions are rows $0$ to $2$ and rows $2$ to $4$. Row 2 is in both.

_Practice:_ [Max Pooling: Downsampling by Keeping the Strongest Response](problem:vision-pool-max)

_Practice:_ [Average Pooling: Downsampling by Smoothing Instead of Selecting](problem:vision-pool-average)

_Practice:_ [Adaptive Average Pooling: The Modern Flatten Replacement](problem:vision-pool-adaptive-average)

## Assembling a classifier

A **block** is convolution, then ReLU, then pooling. ReLU keeps only positive evidence. Without it, two convolutions in a row would collapse into one linear map. Stacking blocks gives a feature extractor. Each block sees the previous block's output.

The end of the network must become a vector. **Flatten** turns a $(C, H, W)$ array into one long vector without changing any values. A `Linear` layer then maps that vector to class scores. Softmax and cross-entropy turn the scores into probabilities and a loss.

_Practice:_ [Flatten: Bridging Convolutional and Linear Layers](problem:vision-cnn-flatten)

_Practice:_ [One CNN Block: Convolution, Activation, Pooling](problem:vision-cnn-one-block)

_Practice:_ [Stacking Multiple CNN Blocks](problem:vision-cnn-stack-blocks)

_Practice:_ [Full CNN Classifier](problem:vision-cnn-full-classifier)

## Normalization and residual connections

**Batch normalization** standardizes each channel using the batch mean and variance, then applies a learned scale $\gamma$ and shift $\beta$. Take one channel with values $[1, 2, 3, 4]$. The mean is 2.5 and the variance is 1.25. The normalized values are $[-1.342, -0.447, 0.447, 1.342]$. During evaluation the layer uses running averages from training, not the statistics of one test image.

A **residual connection** adds the input back to a block's output: $\text{out} = \text{ReLU}(x + F(x))$. If the input is $x = [1, -2]$ and the block output is $F(x) = [0.5, -1]$, the result is $\text{ReLU}([1.5, -3]) = [1.5, 0]$. The block only has to learn a correction. If the best answer is no change, $F(x)$ can be zero. The gradient also has a direct path back through the addition.

_Practice:_ [Batch Normalization](problem:vision-modern-batchnorm)

_Practice:_ [Residual (Skip) Connection](problem:vision-modern-residual-block)

## Cheap channel mixing and upsampling

A **1 by 1 convolution** looks at one pixel only. It mixes channels at each position. It is useful for shrinking channels before an expensive 3 by 3 convolution. Going from 256 to 64 channels costs $256 \times 64 = 16{,}384$ weights.

A **transposed convolution** does the reverse. It upsamples. Each input value stamps a scaled copy of the kernel into the output. Take input $[[1, 2], [3, 4]]$, a 2 by 2 kernel of ones and stride 2. The output is a 4 by 4 grid where each input value fills its own 2 by 2 block: $[[1,1,2,2],[1,1,2,2],[3,3,4,4],[3,3,4,4]]$. It does not undo a convolution exactly.

A **depthwise-separable** convolution splits one job into two. A depthwise step filters each channel alone. A 1 by 1 step mixes the channels. For 256 channels and a 3 by 3 kernel, a regular layer needs $589{,}824$ multiply-adds per position. The separable version needs $67{,}840$, about 8.7 times fewer.

_Practice:_ [1x1 Convolution (Bottleneck)](problem:vision-modern-pointwise-conv)

_Practice:_ [Transposed Convolution](problem:vision-modern-transposed-conv)

_Practice:_ [Depthwise-Separable Convolution](problem:vision-modern-depthwise-separable)

## Common mistakes

- **Counting weights as one per pixel.** A convolution's weights depend on kernel size and channels, not the image size.
- **Forgetting input channels in the parameter count.** A layer has $C_{\text{out}} \times C_{\text{in}} \times k_H \times k_W$ weights.
- **Using an even kernel with same padding.** An even kernel cannot center on a single pixel, so the output size is off by one.
- **Expecting transposed convolution to invert convolution.** It restores the shape, not the original values.
- **Using batch statistics at test time.** Call `model.eval()` so batch norm uses running averages.

## Check yourself

1. A 5 by 5 input with a 3 by 3 kernel, stride 1, no padding. What is the output size?
2. A 7 by 7 input with a 3 by 3 kernel and stride 2. What is the output side length?
3. A layer maps 3 channels to 16 channels with 3 by 3 kernels, without bias. How many weights?
4. After batch normalization and before $\gamma$ and $\beta$, what is the mean of a channel?
5. About how many times fewer multiply-adds does a depthwise-separable layer need for 256 channels and a 3 by 3 kernel?

<details class="answers">
<summary>Show answers</summary>

1. $5 - 3 + 1 = 3$, so a 3 by 3 output.
2. $\lfloor (7 - 3)/2 \rfloor + 1 = 3$.
3. $16 \times 3 \times 3 \times 3 = 432$.
4. Zero. The normalization centers each channel on its batch mean.
5. About 8.7 times, since $589{,}824 / 67{,}840 \approx 8.69$.

</details>
