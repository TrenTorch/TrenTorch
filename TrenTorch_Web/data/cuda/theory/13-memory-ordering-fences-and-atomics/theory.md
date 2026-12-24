# Memory ordering, fences and atomics

## Why `__syncthreads()` is not the whole story

`__syncthreads()` orders memory for **one block**. Blocks run independently, and threads can see each other's global writes in different orders unless you say otherwise. CUDA gives you three kinds of tools.

## Fences

- `__threadfence_block()` (`cuda::thread_scope_block`, `.cta`): writes before the fence are visible to the block (through SMEM / L1) before writes after it.
- `__threadfence()` (`cuda::thread_scope_device`, `.gpu`): visible in the shared L2 cache to *all threads on the device* (including co-resident blocks / cluster peers).
- `__threadfence_system()` (`cuda::thread_scope_system`, `.sys`): visible across host CPU and peer GPUs (required when signaling mapped pinned host memory or NVLink peers).

::figure memory-scopes-proxies | CUDA thread scopes restrict cache coherence traffic to the narrowest domain (.cta, .gpu, .sys), and async engines require explicit proxy fences.

A fence orders **this thread's own** memory operations. It does *not* make other threads wait. Waiting needs a barrier, a flag, or an atomic. Notice also two modern CUDA mechanisms from the CUDA Programming Guide:
1. **Release / acquire atomics (`cuda::atomic<T, Scope>`):** Pairing `store(val, cuda::memory_order_release)` with `load(cuda::memory_order_acquire)` fuses memory ordering directly into the flag write/read at the tightest necessary scope (for instance `thread_scope_block` or `thread_scope_device`) without issuing an overly broad fence or marking unrelated buffers `volatile`.
2. **Async proxies (`fence_proxy_async`):** Dedicated asynchronous hardware engines (such as CC 9.0+ TMA) operate in the *async proxy* rather than the generic load/store proxy, so normal SM writes to shared or global memory require a `cuda::device::experimental::fence_proxy_async_shared_cta()` (or TMA barrier) before the async engine reads them.

## The "last block done" pattern

How do you finish a multi-block reduction in **one** kernel? Each block writes its partial result, issues `__threadfence()`, then does `atomicAdd(&counter, 1)`. The block that gets `counter == gridDim.x − 1` knows every other block's partial is visible and performs the final combine.
```cuda
/* write partial[blockIdx.x]; __threadfence();
   ticket = atomicAdd(&counter, 1);
   if (ticket == gridDim.x - 1) { /* final sum over partial[] */ } */
```
Without the fence, the last block can read a stale `partial[]` entry. The classic bug is forgetting the fence or reading the partials through a non-volatile cached path.

::figure last-block-atomic-fence | Last-block reduction coordination: each block flushes its partial[] write with __threadfence() before incrementing the global atomic ticket so the final block never reads stale data.

## Atomics: semantics and cost

`atomicAdd`, `atomicMax`, `atomicCAS`, `atomicExch` perform an indivisible read-modify-write. They execute in the L2 for global memory (≈ one result per cycle per address, with many addresses in parallel) and in the SM for shared memory.
- **Same-address contention** serializes: if 90% of N = 2²⁶ updates hit one bin at roughly 1 ns each, that is ≈ 60 ms of serialization *(illustrative)* versus ≈ 0.3 ms for the same traffic spread across bins.
- **`atomicCAS` loops** build any missing atomic (e.g., float `atomicMax`) but can retry under contention.
- **Float atomics are non-deterministic in order**, so sums differ run to run in the last digits (E2).

## Visibility and `volatile`

`volatile` stops the compiler from caching a global/shared value in a register; it is how spin-wait flags are read. Spinning on a flag written by *another block* is dangerous: if that block is not yet resident (no free SM slot) it may never run → deadlock. This is the formal reason behind "blocks cannot wait for each other" (B2).

## Tools to find these bugs

`compute-sanitizer` has four tools: `memcheck` (out-of-bounds), `racecheck` (shared-memory races), `synccheck` (illegal barrier use), `initcheck` (uninitialized reads). Profiling and debugging workflows build directly on these four sanitizer passes (F5).

## Pitfalls

- **Expecting __threadfence() to make other threads wait.** It only orders this thread's own memory operations. Use a barrier, a flag, or an atomic when another thread must wait for you.
- **Skipping the fence in the last-block pattern.** Without __threadfence() before the atomicAdd, the last block can read a stale partial result. Write the partial, fence, then take the ticket.
- **Spin-waiting on another block's flag.** If that block is not resident it never runs, and the kernel deadlocks. Use the last-block pattern or a second kernel instead.
- **Funneling all updates into one address.** When 90% of 2^26 updates hit one bin, the chapter estimates about 60 ms of serialization, versus about 0.3 ms when spread across bins. Spread the updates across bins or accumulate privately first.
- **Expecting bit-identical float sums from atomics.** Float atomics do not fix the order of additions, so results differ in the last digits from run to run. Accept that, or use a fixed-order reduction when exact repeatability matters.

## Check yourself

*PMPP reference:* Ch. 9 (atomic operations, throughput and contention, privatization), Ch. 11 (single-pass scan and inter-block coordination), Ch. 22 (advanced practices).

1. What does `__threadfence()` guarantee, and what does it not?
2. Why can spin-waiting on another block's flag deadlock?
3. How many global atomics does the last-block pattern issue for a grid of 1,000 blocks?

<details class="answers">
<summary>Show answers</summary>

1. orders this thread's own writes for visibility device-wide; does not make others wait.
2. the other block may not be resident.
3. 1,000.

</details>
