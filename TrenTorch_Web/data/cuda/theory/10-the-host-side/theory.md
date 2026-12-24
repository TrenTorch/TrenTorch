# The host side

## The standard flow

```cuda
float *d_x;
cudaMalloc(&d_x, n * sizeof(float));                      // 1. allocate on device
cudaMemcpy(d_x, h_x, n * sizeof(float), cudaMemcpyHostToDevice);  // 2. copy in
kernel<<<grid, block>>>(d_x, /* ... */, n);               // 3. launch (async)
cudaMemcpy(h_y, d_y, n * sizeof(float), cudaMemcpyDeviceToHost);  // 4. copy out (waits)
cudaFree(d_x);                                            // 5. release
```

::figure host-async-pinned-copy | Host command queue and memory staging: pageable buffers require a CPU staging copy before DMA, whereas pinned (cudaMallocHost) buffers transfer via direct DMA and enable async overlap.

The CUDA runtime initializes the **primary context** lazily on the first runtime call (which can add ~100 ms startup overhead; call `cudaInitDevice` or `cudaFree(0)` before timing benchmarks). For synchronous `cudaMemcpy`:
- **Device-to-Host** transfers always block the host until prior device work and the transfer complete.
- **Host-to-Device** transfers on pageable memory copy into an internal pinned staging buffer before DMA; for tiny copies (<= 64 KB) `cudaMemcpy` can return before DMA finishes on the GPU, though it still serializes the default stream. **Device-to-Device** `cudaMemcpy` returns asynchronously once queued.
- **`cudaDeviceSynchronize()`** (or `cudaStreamSynchronize`) is the explicit host barrier when no blocking copy follows.

## Errors

Launches are queued asynchronously, so `kernel<<<>>>()` has a `void` return type and reports nothing directly. Call **`cudaPeekAtLastError()`** immediately after a launch to check launch-configuration errors without clearing state, or **`cudaGetLastError()`** to read and reset the per-thread error variable. **Sticky vs non-sticky errors:** invalid launch parameters are non-sticky (recoverable once queried), whereas a device-side hardware trap (out-of-bounds write, misaligned `float4`, `assert`) triggers a sticky error that surfaces on the next `cudaDeviceSynchronize()` or `cudaMemcpy` and poisons that CUDA context until process exit or `cudaDeviceReset()`. Wrap every runtime call in an error-checking macro. In this course the simulator additionally pinpoints out-of-bounds accesses, double frees, and leaks down to the kernel, block, and thread.

## Memory discipline

Every `cudaMalloc` needs a `cudaFree` (prefer RAII wrappers in C++ or allocate workspace buffers once outside training/inference loops). For host-side staging, **`cudaMallocHost` / `cudaHostAlloc`** pins physical OS pages so GPU DMA engines read and write directly at peak PCIe speed—essential for `cudaMemcpyAsync` (F2). Use `cudaHostAllocWriteCombined` for write-only host->device staging buffers to skip CPU L1/L2 cache snooping, and `cudaHostAllocMapped` (`cudaHostGetDevicePointer`) when a kernel reads host memory infrequently over PCIe (zero-copy). Pin only bounded transfer buffers: over-pinning shrinks OS virtual memory and slows host allocation. Leaked device memory is reported in the run report.

## Interactive: Who is waiting for whom?

<div class="cuda-viz" data-viz="VIZ-HOST-TIMELINE" data-title="Who is waiting for whom?" data-spec="VIZ-HOST-TIMELINE"></div>

## Pitfalls

- **Reading output right after a launch.** Kernel launches are asynchronous, so the output buffer may not be ready yet. Use cudaMemcpy, which waits, or cudaDeviceSynchronize() before reading results.
- **Ignoring launch errors.** A launch does not return an error directly. Call cudaGetLastError() after the launch, and check the return codes after synchronizing.
- **Leaking device memory inside a loop.** Forgetting cudaFree in a 1,000-iteration loop leads to an out-of-memory error eventually. Pair every cudaMalloc with a cudaFree, or allocate once outside the loop.
- **Mixing up cudaMemcpy's argument order or direction flag.** The call is `cudaMemcpy(dst, src, bytes, kind)`, and swapping the pointers or using the wrong `kind` copies the wrong way or fails. Check that dst, src and `cudaMemcpyHostToDevice` or `cudaMemcpyDeviceToHost` agree.

## Check yourself

1. After a kernel launch returns, is the output buffer ready?
2. What happens if you forget `cudaFree` in a loop of 1,000 iterations?

<details class="answers">
<summary>Show answers</summary>

1. Not necessarily: launch is async.
2. leak ⇒ out-of-memory error eventually.

</details>

## Practice

[CU-001 Vector Addition](problem:CU-001)
