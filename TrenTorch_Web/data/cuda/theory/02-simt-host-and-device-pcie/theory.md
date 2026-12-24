# SIMT, host and device, PCIe

## Host and device

Your program runs in two places. The **host** is the CPU and its RAM. The **device** is the GPU and its own memory (VRAM). They occupy distinct physical memories: a pointer returned by `cudaMalloc` points into device memory and cannot safely be dereferenced from ordinary CPU code (under 64-bit Unified Virtual Addressing, the runtime can still query whether any pointer lives on host or device via `cudaPointerGetAttributes`, even though accessing device memory directly from the host causes a page fault unless Unified Memory or coherent NVLink-C2C is used). A typical program allocates on the device, copies input over, launches a kernel, copies the result back.

<div class="cuda-diagram" data-diagram="cpu-gpu-system" data-title="The host, the device and the road between them"></div>

## SIMT in one paragraph

**SIMT** (Single Instruction, Multiple Threads) means the hardware fetches and issues *one* instruction for a bundle of 32 threads called a **warp**, and all active threads in that warp execute it in lockstep, each on its own private registers and local addresses. You write scalar code as if for a single thread (`out[i] = max(in[i], 0)`); the SM assigns each thread to a lane of a warp. Unlike CPU SIMD where the programmer packs fixed-width vectors manually, SIMT gives every thread its own registers and lets lanes take divergent branches (at the serialization cost measured in C1). Starting with Volta (CC 7.0), Independent Thread Scheduling tracks a separate program counter and call stack per thread inside the warp.

## Compilation: nvcc, PTX, SASS, and fatbin

CUDA source files mix host C++ and device `__global__` / `__device__` functions. The `nvcc` compiler driver splits them into two separate toolchains:

::figure nvcc-compilation-pipeline | NVCC separates host C++ and device CUDA code into PTX virtual ISA, native SASS CUBINs, and a fatbin executable supporting runtime JIT (CUDA Programming Guide Fig. 8).

- **PTX (`compute_XY`)** is a stable virtual assembly ISA independent of any specific hardware generation.
- **CUBIN (`sm_XY`)** is native machine code (SASS) compiled by `ptxas` for an exact GPU Compute Capability (e.g., `sm_80` for Ampere A100, `sm_90` for Hopper H100, `sm_100` for Blackwell).
- **Fatbin container & forward compatibility.** A binary can embed multiple `sm_XY` CUBINs plus one `compute_XY` PTX stage. Binaries are forward-compatible across minor revisions of the same major compute capability (for example, `sm_80` runs natively on `sm_86`/`sm_89`). On a brand-new major architecture where no matching CUBIN exists inside the executable, the CUDA driver JIT-compiles the embedded PTX to native SASS at startup and caches the compiled machine code in the local compute cache.

## PCIe: the road between the two worlds

Copies between host and device usually travel over **PCIe**. A PCIe 4.0 x16 link moves roughly 25-32 GB/s each way (spec); PCIe 5.0 x16 reaches ~64 GB/s; PCIe 3.0 x16, which a T4 uses, about 12-16 GB/s. On tightly coupled CPU+GPU systems (such as Grace Hopper / Blackwell), **NVLink-C2C** replaces PCIe with hundreds of GB/s of coherent chip-to-chip bandwidth. Even then, the GPU's own HBM/GDDR memory is far faster (T4: 320 GB/s, A100: ~2,039 GB/s, H100: ~3,350 GB/s).

Work an example. Copy 1 GB to an A100 over PCIe 4.0: about 40 ms. Read that same 1 GB from the A100's own memory: about 0.5 ms. The copy is nearly **80 times** slower than the thing you wanted to do with the data. Two consequences follow: copy as little as possible, and keep data on the device between kernels.

Pinned (page-locked) host memory and asynchronous copies narrow the gap a little; chapters B5 and F2 cover them.

## The lifetime of a launch

1. Host calls the kernel with `kernel<<<grid, block>>>(args)`.
2. The call returns **immediately**; the GPU works in the background (the launch is asynchronous).
3. Host synchronizes (`cudaDeviceSynchronize`) or does a blocking `cudaMemcpy`, which waits for prior work to finish.

## Interactive: The expensive highway

<div class="cuda-viz" data-viz="VIZ-HOST-DEVICE-PCIE" data-title="The expensive highway" data-spec="VIZ-HOST-DEVICE-PCIE"></div>

## Interactive: One instruction, thirty-two lanes

<div class="cuda-viz" data-viz="VIZ-SIMT-LOCKSTEP" data-title="One instruction, thirty-two lanes" data-spec="VIZ-SIMT-LOCKSTEP"></div>

## Check yourself

1. After `kernel<<<…>>>(…)` returns, is the kernel finished? How do you wait for it?
2. Why does a host pointer passed straight to a kernel not work?
3. A pipeline needs 5 kernels on the same 2 GB buffer. How many PCIe copies are needed at minimum?

<details class="answers">
<summary>Show answers</summary>

1. No; `cudaDeviceSynchronize` / blocking `cudaMemcpy` / events.
2. Separate address spaces.
3. 2 (in once, out once).

</details>

## Pitfalls

- Timing a kernel with a host clock without synchronizing; you measure only the launch.
- Re-copying data to the GPU for every kernel in a chain.

## Practice

[CU-001 Vector Addition](problem:CU-001): your first complete host → device → host round trip.
