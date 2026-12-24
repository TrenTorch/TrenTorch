# Launch overhead, CUDA graphs and dynamic parallelism

## Launch overhead is a fixed tax

Each kernel launch costs **≈ 3-10 µs** of host-side time and a similar-order latency before the first block starts *(approx.)*. A kernel that does 2 µs of real work is dominated by launching.
Example: a model with 1,000 tiny kernels (each 5 µs of GPU work) launched one by one: if launch is 5 µs and the GPU is idle during gaps ⇒ ≈ 5-10 ms, **half or more of it overhead**. This is why small-batch inference is "launch-bound".

## CUDA graphs

Capture a sequence of operations once (kernels, copies, dependencies) as a **graph**, instantiate it into a `cudaGraphExec_t`, and launch the entire DAG with a single host call. Per-node launch overhead drops below ≈ 1 µs, and the driver pre-validates dependencies ahead of time. The 1,000-kernel example drops from ≈ 5-10 ms of host gap to < 1 ms. Two construction workflows exist:
- **Stream capture:** bracket existing multi-stream code with `cudaStreamBeginCapture` / `cudaStreamEndCapture` (fork/join via `cudaEventRecord` + `cudaStreamWaitEvent`).
- **Explicit Graph API:** wire nodes manually with `cudaGraphAddKernelNode`, `cudaGraphAddMemcpyNode`, **Memory Alloc/Free nodes** (`cudaGraphAddMemAllocNode` / `MemFreeNode`, which alias physical memory across non-overlapping lifetimes without re-allocating), **Conditional nodes** (`IF` / `WHILE` / `SWITCH`, running device-controlled loops without returning to the CPU), and **Device Graph Launch** (`cudaGraphLaunch` from inside a kernel with `cudaGraphFireAndForgetStream` or `cudaGraphTailLaunch`). Shapes and buffer topologies are fixed at instantiation, while scalar parameters or pointers can be patched cheaply in-place via `cudaGraphExecKernelNodeSetParams` or `cudaGraphExecUpdate`.

::figure cuda-graphs-and-pdl | Repeated kernel launches pay ~3-10 us host gaps, whereas CUDA Graphs instantiate the whole DAG once with optional conditional IF/WHILE nodes and device tail launches (CUDA Guide Figs. 21-38).

## Fusion vs graphs

Fusion removes **traffic and launches**; graphs remove **only launch overhead**. Use graphs when you cannot fuse (different shapes/libraries) and fusion when the intermediate traffic matters.

## Dynamic parallelism

A running kernel on Compute Capability 3.5+ can launch **child grids** without returning to the host (device-side `kernel<<<>>>()`). This suits truly irregular, coarse-grained recursion (adaptive meshes, sparse spatial trees) where work shape is data-dependent. **Constraints & modern guidance (CUDA 12/13):** each child launch still pays microsecond-order launch tax, parent device state consumes device runtime heap pools, and `cudaDeviceSynchronize()` from device code was deprecated and removed on CC 9.0+ in favor of asynchronous device synchronization (`cudaStreamWaitEvent`, child streams, or **CUDA Device Graph Launch** using `cudaGraphTailLaunch` to run follow-on work after the current grid completes cleanly). Avoid launching tiny child grids: flatten work into grid-stride loops or frontier queues (E10) whenever possible.

## Interactive: Gaps between kernels

<div class="cuda-viz" data-viz="VIZ-LAUNCH-OVERHEAD" data-title="Gaps between kernels" data-spec="VIZ-LAUNCH-OVERHEAD"></div>

## Pitfalls

- **Changing the shape or arguments of a captured CUDA graph.** Shapes and arguments are fixed at capture. Capture one graph per shape, or use the graph-update APIs.
- **Launching a chain of 1,000 tiny kernels one at a time for small-batch inference.** Launch overhead can take half or more of the time. Capture the sequence as a graph, which cuts the overhead from about 5-10 ms to about 1 ms.
- **Using dynamic parallelism to launch many tiny child grids.** Each child launch has overhead, so many tiny children are slower than a flat version. Flatten the work with a frontier queue instead.
- **Reading only the kernel times and ignoring the gaps between them.** The gaps are where launch overhead hides. Look at the timeline for idle time between kernels.

## Check yourself

*PMPP reference:* Ch. 21 (CUDA dynamic parallelism: motivation, overhead, nested kernels, memory visibility between parent and child, streams), Ch. 22 (advanced practices: asynchronous execution and graphs context).

1. Kernel work = 3 µs, launch overhead = 5 µs, 1,000 launches: overhead share of total?
2. Name one situation where dynamic parallelism is justified and one where it is not.
3. Which reduces *memory traffic*: fusion or graphs?

<details class="answers">
<summary>Show answers</summary>

1. 5/(5+3) = 62.5% overhead.
2. justified: adaptive refinement with large children; not: many tiny children.
3. fusion.

</details>
