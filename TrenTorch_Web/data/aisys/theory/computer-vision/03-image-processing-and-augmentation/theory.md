# Image Processing and Augmentation

## Color, brightness and resizing

A color pixel has three numbers, red, green and blue. For a single brightness value, the eye is most sensitive to green. The standard **luma** formula weights the channels as $Y = 0.299R + 0.587G + 0.114B$. The weights sum to 1, so a gray pixel keeps its value. Take $(R, G, B) = (200, 100, 50)$. Then $Y = 59.8 + 58.7 + 5.7 = 124.2$.

**Normalization** then shifts and scales each channel with the dataset mean and standard deviation: $\hat{x} = (x - \mu)/\sigma$. The constants must come from the training set and be reused at inference. Forgetting this is a common silent bug.

Resizing needs values at fractional positions. **Bilinear interpolation** blends the four nearest input pixels, weighted by distance. Pixel centers sit at $i + 0.5$, so output pixel $d$ maps to input position $(d + 0.5)\,\frac{\text{in}}{\text{out}} - 0.5$. Resize a $2 \times 2$ image $[[0, 10], [20, 30]]$ to $3 \times 3$. The center output pixel maps to input position $0.5$ on both axes. Its value is the average of the four pixels, $15$.

_Practice:_ [Grayscale & Channel Normalization](problem:vision-grayscale-channel-normalization)

_Practice:_ [Bilinear Interpolation](problem:vision-bilinear-resize)

## Edges and smoothing

An edge is a place where brightness changes quickly. The **Sobel** operator estimates horizontal and vertical derivatives with $3 \times 3$ kernels. Each kernel differentiates in one direction and smooths with weights $1, 2, 1$ in the other. Take a $3 \times 3$ patch with 255 in the right column and 0 elsewhere. The horizontal response is $G_x = (1 + 2 + 1) \times 255 = 1020$, and $G_y = 0$. The gradient magnitude is $\sqrt{G_x^2 + G_y^2} = 1020$.

**Gaussian blur** averages neighbours with bell-curve weights. With $\sigma = 1$ and three taps, the weights are $g(-1) = g(1) = 0.2741$ and $g(0) = 0.4519$. They sum to 1, so brightness is preserved. The 2-D blur is separable: blur rows, then columns.

_Practice:_ [Sobel Edge Detection](problem:vision-sobel-edge-detection)

_Practice:_ [Gaussian Blur](problem:vision-gaussian-blur)

## Contrast and binary cleanup

**Histogram equalization** spreads brightness levels by mapping each level through the image's own cumulative distribution. Take values $[50, 50, 100, 200]$. The CDF counts are 2, 3 and 4. The smallest count is 2, and $N = 4$. Level 50 maps to $(2 - 2)/(4 - 2) \times 255 = 0$. Level 100 maps to $127.5$. Level 200 maps to $255$. Order is kept, and the spread is wider.

**Erosion** keeps a pixel only if the whole structuring element fits in the white region. **Dilation** turns a pixel white if the element touches any white pixel. Erosion followed by dilation is an **opening**. It removes small specks and keeps large shapes.

**Connected components** label pixels that are linked through foreground neighbours. With 4-connectivity only up, down, left and right count. The mask $[[1, 0, 1], [0, 0, 0], [1, 1, 0]]$ has 3 components: the top-left pixel, the top-right pixel, and the bottom-left pair.

_Practice:_ [Histogram Equalization](problem:vision-histogram-equalization)

_Practice:_ [Morphological Operations](problem:vision-morphological-operations)

_Practice:_ [Connected-Component Labeling](problem:vision-connected-components)

## Geometric augmentation

Augmentation creates new training images by changing old ones. Rotation is a common example. The direct method sends each input pixel to its rotated spot, and this leaves holes. **Inverse mapping** does the opposite. For each output pixel, rotate its coordinate backward to find the source pixel. With nearest-neighbour sampling, round that source position. Output pixels whose source is outside the image become zero.

Labels that depend on position, such as boxes and keypoints, must be transformed with the image.

_Practice:_ [Image Rotation & Inverse Mapping](problem:vision-image-rotation)

## Mixing examples

**Mixup** blends two images, $\tilde{x} = \lambda x_i + (1 - \lambda) x_j$, and blends the labels in the same ratio. With $\lambda = 0.7$, a picture that is 70% cat and 30% dog gets the label $[0.7, 0.3]$. The mixing weight $\lambda$ comes from a Beta distribution.

**CutMix** pastes a rectangle from one image onto another. The patch covers a fraction $1 - \lambda$ of the area. Take a $32 \times 32$ image and $\lambda = 0.75$. The patch covers 25% of the area, so its side is $\sqrt{0.25} \times 32 = 16$ pixels and it holds $256$ pixels. If the patch is clipped at the border, the label weight must use the clipped area. Here it is kept, and $\lambda' = 1 - 256/1024 = 0.75$.

_Practice:_ [Mixup](problem:vision-mixup)

_Practice:_ [CutMix](problem:vision-cutmix)

## Measuring segmentation

When an object covers few pixels, accuracy is misleading. A model that predicts background everywhere scores high accuracy. **Dice loss** measures overlap instead. Its soft version uses predicted probabilities $p$ and targets $t$:

$$\text{Dice} = \frac{2\sum p_i t_i}{\sum p_i + \sum t_i}$$

Take $p = [0.9, 0.8, 0.1]$ and $t = [1, 1, 0]$. The numerator is $2 \times 1.7 = 3.4$. The denominator is $1.8 + 2 = 3.8$. So Dice is $0.895$ and the loss is $0.105$.

**Mean IoU** uses a confusion matrix $C$, where $C_{ij}$ counts pixels with true class $i$ predicted as class $j$. For each class, $\text{IoU} = C_{cc} / (\text{row}_c + \text{col}_c - C_{cc})$. Take $C = [[5, 1], [2, 4]]$. The IoUs are $5/8 = 0.625$ and $4/7 = 0.571$. Their mean is $0.598$.

_Practice:_ [Dice Loss](problem:vision-dice-loss)

_Practice:_ [Confusion Matrix & Mean IoU](problem:vision-mean-iou)

## Common mistakes

- **Normalizing with per-image statistics.** Use the training-set mean and standard deviation for every image.
- **Using `align_corners=True` by accident when porting.** It shifts pixel values compared with the default.
- **Applying a geometric augmentation to the image but not the labels.** Boxes and masks must move with the image.
- **Mixing labels without the true area.** CutMix needs the area after clipping at the border.
- **Averaging per-image IoU.** Accumulate the confusion matrix over the whole set, then compute IoU.

## Check yourself

1. Compute luma for $(R, G, B) = (0, 255, 0)$.
2. The Sobel response for a column of 255 on the right of a $3 \times 3$ patch: what is $G_x$?
3. A mask has 3 foreground pixels in one connected group and 1 separate pixel. How many components?
4. With $\lambda = 0.25$ in CutMix on a $64 \times 64$ image, how many pixels does the pasted patch cover?
5. A confusion matrix has $C_{00} = 5$, row sum 6 and column sum 7. What is IoU for class 0?

<details class="answers">
<summary>Show answers</summary>

1. $0.587 \times 255 = 149.685$.
2. $(1 + 2 + 1) \times 255 = 1020$.
3. 2 components.
4. The patch covers $1 - 0.25 = 0.75$ of the area, so $0.75 \times 4096 = 3072$ pixels.
5. $5 / (6 + 7 - 5) = 5/8 = 0.625$.

</details>
