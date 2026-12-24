# How blocks land on SMs

## Blocks are independent

The GigaThread Engine assigns each block to an SM and the block stays resident on that same SM (or GPC for clusters) until all of its warps finish. Two rules follow, and you must design for both:
1. **No ordering.** Block 7 may run before block 0, or at the same time. Never assume order.
2. **No cooperation across blocks** within a kernel (outside an explicit CC 9.0+ cluster). Ordinary blocks cannot wait for each other; attempting a spin-wait across blocks deadlocks when a waited-on block is still queued behind the spinning block. To combine results across blocks use atomics (E5), cooperative grid launches (`cudaLaunchCooperativeKernel` when the whole grid fits resident), or a second kernel.

::figure automatic-scalability | Automatic scalability: the same compiled 8-block grid executes seamlessly across a 2-SM GPU (4 waves) or 4-SM GPU (2 waves) with arbitrary scheduling order (CUDA Guide Fig. 4).

This independence is what lets the same binary scale transparently from a 20-SM laptop GPU to a 132-SM data-center GPU: more SMs simply retire more blocks per wave. On newer architectures (CC 10.0+), **Cluster Launch Control** additionally lets persistent workers steal unstarted blocks dynamically to mitigate uneven per-block work and tail-effect stalls.

<div class="cuda-diagram" data-diagram="block-scheduling" data-title="Blocks handed to SMs"></div>

## Residency

An SM holds several blocks at the same time, as many as its registers, shared memory and thread slots allow. All resident blocks' warps compete for the SM's schedulers. A block that is not resident waits in the queue.

## Waves and the tail effect

Suppose a GPU can hold 864 blocks at once (108 SMs × 8 blocks each, hypothetical). A grid of 1,000 blocks runs in two "waves": 864 in the first, only 136 in the second. In the second wave most SMs idle, so average utilization is 1000 / (2 × 864) ≈ **58%**. A grid of 1,728 blocks fills both waves perfectly. This **tail effect** is why a very small grid, or an awkward size, can underuse the machine. Grid-stride loops (D-chapters and plan §E1) are one fix.

## Interactive: Blocks find a home

<div class="cuda-viz" data-viz="VIZ-BLOCK-SCHEDULER" data-title="Blocks find a home" data-spec="VIZ-BLOCK-SCHEDULER"></div>

## Pitfalls

- **Assuming block 0 runs first.** Block 7 may run before block 0 or at the same time. Write code that gives the right answer in any block order.
- **Having one block wait for another.** Blocks cannot wait for each other inside a kernel. Combine results with atomics or with a second kernel.
- **Launching a grid that leaves the last wave mostly idle.** 1,000 blocks on 864 slots averages about 58% utilization. Use a grid-stride loop, or pick a grid size that fills whole waves.
- **Hardcoding the number of SMs.** The same program runs on a 20-SM laptop GPU and a 132-SM data-center GPU. Write kernels that are correct for any grid size, and if you size a grid-stride launch by the machine, read the SM count at run time (for example `multiProcessorCount` from `cudaGetDeviceProperties`).

## Check yourself

1. Can block 3 read a value block 2 wrote earlier in the same kernel? Why not?
2. A grid has 100 blocks and the GPU can run 108 at once. What is wasted?
3. Why is "independent blocks" good for portability?

<details class="answers">
<summary>Show answers</summary>

1. No ordering or residency guarantee.
2. 8 slots idle (7%).
3. the same program maps to any SM count.

</details>

## Practice

[CU-001 Vector Addition](problem:CU-001): run with different block sizes and read the report.
