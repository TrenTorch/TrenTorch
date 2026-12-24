# Performance and Efficiency

Training and serving a model cost time, memory, and money. Before you make something faster, you need to measure it, count what it uses, and know which resource is the limit. This chapter covers how to measure, how to count parameters, bytes and FLOPs, how to shrink numbers with quantization, pruning and lower precision, and why fused and compiled code runs faster.

## Measure before you optimize

"Is this faster?" needs a number from a clock, measured the same way each time. A timing wrapper calls the function, reads a high-resolution clock before and after, and returns both the result and the elapsed time. Use `time.perf_counter()`, which is meant for measuring intervals. Repeat the run and report the median, since one run can be noisy.

_Practice:_ [Timing Decorator](problem:systems-perf-timing-decorator)

## Counting parameters, bytes and FLOPs

A **parameter** is one learnable number. A `Linear` layer with 10 inputs and 4 outputs has a $10 \times 4$ weight matrix and a bias of length 4. That is $40 + 4 = 44$ parameters.

Bytes depend on precision. A `float32` number takes 4 bytes, and an `int8` number takes 1. One billion `float32` weights take 4 GB. Training needs more. Each parameter has a gradient of the same size, and Adam keeps two more buffers. So $10^9$ parameters with Adam take $4 \times 4 = 16$ GB before activations.

A **FLOP** is one floating-point operation. A matrix product of shape $(B, n) \times (n, m)$ takes about $2Bnm$ FLOPs, since each output needs $n$ multiplies and $n$ adds. For a batch of 32 with 512 inputs and 256 outputs, that is $2 \times 32 \times 512 \times 256 = 8{,}388{,}608$ FLOPs, not counting the bias.

Parameters set the file size, bytes set what fits in memory, and FLOPs set compute time.

_Practice:_ [Parameter Counting](problem:systems-perf-parameter-counting)

_Practice:_ [Memory Footprint Estimation](problem:systems-perf-memory-footprint-estimation)

_Practice:_ [FLOPs Estimation (Linear/Conv)](problem:systems-perf-flops-estimation)

## Saving training state

A checkpoint is a file with every parameter, plus the epoch or step reached. It lets a crashed run resume exactly where it stopped. A checkpoint should also store optimizer state, or Adam restarts its averages and the resumed run differs.

_Practice:_ [Checkpointing: Save/Load Parameters to Disk, Resume Training](problem:systems-perf-checkpointing)

## Int8 quantization

Quantization stores each weight with fewer bits. An affine map sends floats to 256 integers, $-128$ to $127$. Set $\text{scale} = (x_{\max} - x_{\min}) / 255$ and pick a `zero_point` so that float $0$ lands on an integer.

For weights in $[-1, 2]$, $\text{scale} = 3 / 255 = 0.01176$ and the zero point is $-43$. The weight $0.35$ maps to $\text{round}(0.35 / 0.01176) - 43 = \text{round}(29.75) - 43 = -13$. Dequantizing gives $(-13 + 43) \times 0.01176 = 0.3529$. The error is $0.0029$, below half the scale, $0.0059$. Rounding can never be off by more than half a step.

Dequantizing cannot undo the rounding.

The tradeoff is size against accuracy. Each float32 weight becomes one byte, so the compression ratio is exactly $4$. The accuracy cost depends on the weights, so measure it: quantize the weight matrix, dequantize it, and compare the error and the downstream results.

_Practice:_ [Float32 to Int8 Mapping (Quantize)](problem:systems-perf-quantize-float32-to-int8)

_Practice:_ [Int8 to Float32 Reconstruction (Dequantize)](problem:systems-perf-dequantize-int8-to-float32)

_Practice:_ [Quantize a Full Weight Matrix, Measure Size/Accuracy Tradeoff](problem:systems-perf-quantize-weight-matrix-tradeoff)

## Reduced precision for training

`float16` has 5 exponent bits. Its largest value is $65504$, and its smallest normal value is about $6.1 \times 10^{-5}$. Its smallest positive value is about $6 \times 10^{-8}$. Anything smaller rounds to exactly $0$. `bfloat16` keeps the `float32` exponent range and gives up precision, so it rarely overflows.

Gradients are often tiny, so `float16` training loses them. **Loss scaling** multiplies the loss by a large factor, such as 1024, before the backward pass, then divides the gradients by the same factor before the update. A gradient of $10^{-8}$ becomes $0$ in `float16` without scaling. With scale 1024 it survives as about $1.02 \times 10^{-5}$, and dividing back gives $1.0 \times 10^{-8}$. If scaling produces an infinity, the step is skipped and the scale is reduced.

**Autocast** chooses the precision per operation. Matrix multiplies and convolutions run in reduced precision, since they are fast there and tolerate the rounding. Reductions and exponentials stay in `float32`.

_Practice:_ [FP16/BF16 Representable Range vs FP32, Why Naive FP16 Training Underflows](problem:systems-perf-fp16-bf16-representable-range)

_Practice:_ [Loss Scaling: Scale the Loss Before Backward, Unscale Gradients Before the Step](problem:systems-perf-loss-scaling)

_Practice:_ [Autocast Concept: Which Ops Run in Reduced Precision, Which Stay in FP32](problem:systems-perf-autocast-concept)

## Pruning and distillation

**Magnitude pruning** sets the smallest-magnitude weights to zero. For $[0.1, -0.5, 0.02, 0.9]$ and sparsity $0.5$, the two smallest magnitudes, $0.1$ and $0.02$, become zero, giving $[0, -0.5, 0, 0.9]$. Pruning everything at once can hurt accuracy, so a schedule prunes gradually. A cubic schedule reaches target sparsity $s_f$ at step $T$ with $s(t) = s_f (1 - (1 - t/T)^3)$. For $s_f = 0.8$ and $T = 10$, step 5 has sparsity $0.7$.

**Knowledge distillation** trains a small student to match a large teacher. The student's loss mixes two terms: a KL divergence to the teacher's softened distribution, and the usual cross-entropy with the true labels. Softening uses a temperature $T$ in the softmax, and the soft term is scaled by $T^2$.

_Practice:_ [Magnitude-Based Pruning, Single Step](problem:systems-perf-magnitude-pruning)

_Practice:_ [Stretch: Iterative Pruning Schedule](problem:systems-perf-iterative-pruning-schedule)

_Practice:_ [Stretch: Basic Knowledge Distillation (Reuses KL Divergence)](problem:systems-perf-knowledge-distillation)

## Why fewer memory trips are faster

A Python `for` loop pays interpreter overhead on every iteration. A single NumPy call pays it once and runs compiled code over the whole array.

On a GPU, an elementwise operation reads its input from memory and writes its output back. A chain of three operations, such as scale, add and ReLU, makes three round trips. **Kernel fusion** does all three in one pass. The idealized memory traffic falls from $3 \times 2n$ values to $2n$, a factor of 3.

Fusion helps only when memory is the limit. The **roofline model** gives the limit. Arithmetic intensity is FLOPs per byte moved, and the ridge point is peak FLOPs divided by peak bandwidth. For a device with $100$ TFLOP/s and $1$ TB/s, the ridge is $100$ FLOP per byte. A kernel at $0.5$ FLOP per byte gets at most $0.5 \times 10^{12} = 500$ GFLOP/s. It is memory-bound. Fusing three operations raises its intensity to $1.5$, which speeds it up. A matrix multiply well above the ridge is compute-bound, and fusion there barely helps.

_Practice:_ [Vectorize a Naive Python Loop into NumPy Ops, Before/After Speed Comparison](problem:systems-perf-vectorize-naive-loop)

_Practice:_ [Kernel Fusion: Fuse Two Elementwise Ops into One Pass, Measure the Win](problem:systems-perf-kernel-fusion)

_Practice:_ [Memory-Bound vs Compute-Bound: The Roofline Model, Why Fusion Helps One but Not the Other](problem:systems-perf-roofline-model)

## Compiled and production graphs

Real GPU kernels, written in CUDA or Triton, launch thousands of threads in blocks. Threads past the data's end do nothing.

`torch.compile` reads a whole function, finds fusable steps, and emits optimized kernels. Eager mode runs one operation at a time and pays dispatch overhead on each. Production serving often exports the model with TorchScript or ONNX, so requests do not run eager Python.

_Practice:_ [Note: Real Kernels Are Written in CUDA/Triton, Not NumPy, What Changes and Why](problem:systems-perf-real-kernels-cuda-triton)

_Practice:_ [Note: torch.compile / Graph Compilation, Why a JIT-Compiled Graph Beats Eager Mode](problem:systems-perf-torch-compile-graph-compilation)

_Practice:_ [Note: TorchScript and ONNX Export, Why Production Serving Does Not Run Eager Python](problem:systems-perf-torchscript-onnx-export)

## Common mistakes

- **Timing once.** One run can be an outlier. Repeat the measurement and report the median.
- **Mixing bits and bytes.** A `float16` number takes 2 bytes, not 2 bits. Check units before comparing sizes.
- **Forgetting optimizer state.** Adam can triple or quadruple the memory of the weights. Count it.
- **Assuming fp16 never underflows.** Small gradients become exactly $0$ below about $6 \times 10^{-8}$. Use loss scaling.
- **Expecting fusion to help everywhere.** It helps memory-bound kernels. Check the roofline first.

## Check yourself

1. How many parameters does a `Linear` layer with 512 inputs and 10 outputs have, bias included?
2. How many bytes do $2 \times 10^8$ `float16` parameters take?
3. A chain of four elementwise operations is fused into one pass. What is the idealized memory-traffic ratio?
4. Why does a gradient of $10^{-8}$ vanish in `float16` without loss scaling, and what does a scale of 1024 do?
5. For a device with peak $200$ TFLOP/s and $2$ TB/s, is a kernel with intensity $50$ FLOP per byte memory-bound?

<details class="answers">
<summary>Show answers</summary>

1. $512 \times 10 + 10 = 5130$.
2. $2 \times 10^8 \times 2 = 4 \times 10^8$ bytes, or 0.4 GB.
3. Unfused traffic is $4 \times 2n$ values and fused is $2n$, so the ratio is $4$.
4. Its magnitude is below the smallest `float16` subnormal, about $6 \times 10^{-8}$, so it rounds to $0$. Scaling by 1024 makes it about $1.02 \times 10^{-5}$, which is representable. Dividing back by 1024 recovers it.
5. The ridge point is $200 / 2 = 100$ FLOP per byte. Intensity $50$ is below it, so the kernel is memory-bound.

</details>
