# ML Compilers

A deep learning framework runs a model as a list of tensor operations. An **ML compiler** reads that list, rewrites it into a faster form, and generates code for a chip. This chapter covers the main ideas, from the intermediate form to sparse weights.

## The intermediate representation

A compiler does not run Python. It turns the model into an **intermediate representation (IR)**, a flat list of statements such as `[out, op, *args]`. Statements appear in topological order, so every argument is defined before it is used.

An **interpreter** checks that the IR means what you think. It walks the list and stores each result under its name. A **UOp graph** stores the same operations as nodes that point to their inputs. **Hash-consing** makes building the same node twice return one shared node, so equal sub-expressions are computed once.

Some rewrites are simple. `x * 1` becomes `x`, `x + 0` becomes `x`, and `3 + 4` becomes `7`. This is **constant folding**. A rewrite is valid only if it keeps the value the same for every input. `x * 0 = 0` fails for floating-point `NaN` and `inf`.

A **kernel cache** stores compiled code so it is not rebuilt. The key must include everything that changes the output: the IR, shapes, dtypes, chip and compiler flags. Leave one out and a stale kernel is reused.

_Practice:_ [NumPy Interpreter for Tensor IR](problem:mlc-numpy-interpreter-tensor-ir), [UOp Graph: Hash-Consing & Toposort](problem:mlc-uop-graph-toposort), [Algebraic Simplification](problem:mlc-algebraic-simplification) and [Kernel Cache Hashing](problem:mlc-kernel-cache-hashing)

## Views, loop order and the GPU grid

A tensor sits in memory as one flat buffer. A **view** adds a `shape`, `strides` (the jump in the buffer for a step along each axis) and an `offset`. The flat position of an index is $\text{offset} + \sum_k \text{index}_k \cdot \text{stride}_k$. For a 2 by 3 array with strides $(3, 1)$, element $(1, 2)$ is at position 5. Transpose changes only the view: its strides become $(1, 3)$, and element $(2, 1)$ is still at position 5. No data is copied.

The CPU loads memory in 64-byte cache lines, so loop order matters. **Interchange** swaps loop order. **Tiling** works on small blocks so their data stays in cache. A **register block** of $m_r$ by $n_r$ values does $2 m_r n_r$ operations per $m_r + n_r$ loads. A 4 by 4 block gives 4 operations per load.

On a GPU, loops become a grid of threads. To cover 1000 items with blocks of 256, the grid needs $\lceil 1000 / 256 \rceil = 4$ blocks. That is 1024 threads, and the last 24 check their index and do nothing. A sum over 1000 values runs in stages of 10: the sizes are $[1000, 100, 10, 1]$, which take three rounds.

_Practice:_ [View Shape, Strides, Offset](problem:mlc-view-shape-strides), [Loop Tiling & Interchange](problem:mlc-loop-tiling-interchange), [Register Blocking & Intensity](problem:mlc-register-blocking-intensity), [Map Loop Axes to CUDA Grid](problem:mlc-map-cuda-grid-dimensions) and [Kernel Splitting: Reductions](problem:mlc-kernel-splitting-reduce)

## Fusion and memory traffic

An element-wise chain such as `relu(neg(x) + 1)` can run as three kernels. Each reads the whole array and writes a new one, which is 6 full-array transfers. **Kernel fusion** runs the chain in one pass: read each element once, apply all three operations in registers, and write once. That is 2 transfers. These operations do little arithmetic per byte, so memory bandwidth is the limit.

A working set that fits in a fast level runs at that level's speed. A **cache-oblivious** algorithm reaches good cache use without knowing the cache size. It halves a matrix transpose recursively, and at some depth the pieces fit in whatever cache exists.

Fusion compilers such as Triton generate one kernel's source for a whole group of operations. Intermediates become local variables that stay in registers.

_Practice:_ [Kernel Fusion](problem:compiler-kernel-fusion), [Memory Bandwidth](problem:compiler-memory-bandwidth), [Cache-Oblivious Algorithms](problem:compiler-cache-oblivious) and [NVIDIA Triton/NVFuser](problem:compiler-nvfuser)

## Quantization: fewer bits per number

An affine **INT8** quantizer stores $x$ as $q = \text{clip}(\text{round}(x / s) + z, -128, 127)$, with scale $s$ and zero point $z$. The reconstruction is $x \approx (q - z) s$. For a range from $-1$ to $3$, the scale is $4 / 255 = 0.015686$ and the zero point is $-64$. Then $x = 0$ maps to $q = -64$ and back to exactly 0. Real zero is stored exactly, which matters for padding and ReLU. The value $x = 1$ maps to $q = 0$, which reconstructs to 1.0039.

Activations change per input, so a **static** scheme measures their range on calibration batches. A min-max observer keeps the largest value ever seen. A moving average adapts to recent batches. For batch maxima 2.0 and 1.0 with decay 0.5, the moving average is $0.5 \cdot 2.0 + 0.5 \cdot 1.0 = 1.5$, while min-max gives 2.0.

**Post-training quantization** chooses the clipping range. For the values $[0.1, -0.2, 0.3, 5.0]$ with 127 levels, the absolute maximum gives a step of $5 / 127 = 0.03937$. Clipping at the 75th percentile of absolute values, 1.475, gives a step of 0.01161. The small values get about three times finer steps, and the outlier 5.0 is clipped.

**Mixed precision** runs matrix multiplies in fp16 on tensor cores. Sums, exponentials, normalization and losses stay in fp32, because fp16 loses accuracy there.

_Practice:_ [INT8 Quantization](problem:compiler-int8-quantization), [Mixed Precision](problem:compiler-mixed-precision), [Activation Quantization](problem:compiler-activation-quantization) and [Post-Training Quantization](problem:compiler-post-training-quantization)

## Sparsity: zeros the hardware can skip

Unstructured pruning zeroes the smallest weights anywhere. It compresses well, but scattered zeros are hard for hardware to skip. **Structured** sparsity forces a pattern. In **2:4** sparsity, every group of four weights keeps at most two non-zeros. The group $[0.1, -0.9, 0.3, 0.5]$ keeps $[0, -0.9, 0, 0.5]$. The hardware stores two values and a small index per group.

**Gradual pruning** removes weight in rounds, with training in between. With a cubic schedule from 0 to 0.9 over $T = 4$ rounds, the sparsity is $0.9 - 0.9(1 - t/T)^3$, which gives $[0, 0.5203, 0.7875, 0.8859, 0.9]$. Most weights go early.

A sparse matrix is stored in **CSR** form. The matrix $[[5, 0, 0], [0, 0, 0], [1, 0, 2]]$ gives `data = [5, 1, 2]`, `indices = [0, 0, 2]` and `indptr = [0, 1, 1, 3]`. Storage is about $2 \cdot \text{nnz} + \text{rows} + 1$ numbers. Here that is 10, more than the dense 9, so the sparse form wins only when most entries are zero.

_Practice:_ [Structured Sparsity](problem:compiler-structured-sparsity), [Unstructured Sparsity](problem:compiler-unstructured-sparsity), [Pruning](problem:compiler-pruning) and [Sparse Kernels](problem:compiler-sparse-kernels)

## Automatic differentiation and checkpointing

A compiler gets gradients by **reverse-mode autodiff**. It runs the program forward, then walks backward applying the chain rule. One backward pass gives the gradient with respect to every input. For $f = xy + x$ at $x = 2$ and $y = 3$, the backward pass gives $\partial f / \partial x = y + 1 = 4$ and $\partial f / \partial y = x = 2$.

**Symbolic** differentiation builds a new expression instead of a number. The derivative of $x \cdot x$ is $(1 \cdot x) + (x \cdot 1)$, which equals 6 at $x = 3$.

Backward needs each layer's activation. **Gradient checkpointing** keeps only every $k$-th activation and recomputes the rest. With $n$ layers the memory is about $n/k + k$. For $n = 16$ this gives 17 for $k = 1$, 8 for $k = 4$, and 17 for $k = 16$. The best choice is $k = \sqrt{n}$.

_Practice:_ [Symbolic Differentiation](problem:compiler-symbolic-diff), [Gradient Checkpointing](problem:compiler-checkpointing) and [Reverse-Mode Autodiff over Graph IR](problem:mlc-reverse-autodiff-graph-ir)

## Common mistakes

- **Leaving a field out of the kernel cache key.** A kernel built for one dtype gets reused for another. Include shapes, dtypes, chip and flags.
- **Choosing tile sizes that ignore the cache.** A tile larger than the cache causes misses. Size tiles from the cache, or use a cache-oblivious method.
- **Quantizing with the absolute maximum when outliers exist.** One large value makes the step coarse for everything. Clip at a percentile and measure the error.
- **Using fp16 for sums and softmax.** Small values round to zero and large ones overflow. Keep reductions in fp32.
- **Expecting unstructured sparsity to run faster.** Most hardware does not skip scattered zeros. Use a pattern such as 2:4.

## Check yourself

1. For a view with shape (4, 5) and strides (5, 1), what is the flat position of element (2, 3)?
2. Why does kernel fusion cut memory traffic for `relu(neg(x) + 1)`?
3. A quantizer has range $[-1, 3]$ and an 8-bit signed format. What is the zero point?
4. The group $[0.8, 0.1, -0.5, 0.2]$ is pruned to 2:4. What remains?
5. With $n = 100$ layers and checkpoint interval $k = 10$, what is the approximate memory in layer-units?

<details class="answers">
<summary>Show answers</summary>

1. The position is $2 \cdot 5 + 3 \cdot 1 = 13$.
2. It reads and writes the array once, not once per operation.
3. The zero point is $-64$, as computed above.
4. The two largest magnitudes are 0.8 and $-0.5$, so the result is $[0.8, 0, -0.5, 0]$.
5. $100 / 10 + 10 = 20$ layer-units.

</details>
