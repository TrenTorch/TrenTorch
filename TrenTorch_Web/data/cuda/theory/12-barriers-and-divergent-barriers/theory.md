# Barriers and divergent barriers

## What `__syncthreads()` guarantees

It is a **block-wide barrier**: no thread continues past it until every thread of the block has reached it, and all shared-memory and global-memory writes made before it are visible to the whole block after it (note: it still only scopes within the block, not across blocks). It is the tool for turning "each thread wrote its piece" into "everyone can read all pieces".

```cuda
tile[t] = global_data[i];   // each thread writes one slot
__syncthreads();            // wait until all slots are written
use(tile[(t + 1) % B]);     // now reading a neighbour's slot is safe
```

::figure barrier-split-arrive-wait | Blocking __syncthreads() forces fast warps to sit idle, whereas CC 8.0+ split-phase cuda::barrier lets warps overlap independent work between arrive() and wait().

## Asynchronous barriers and Cooperative Groups

Since Compute Capability 8.0 (Ampere), CUDA exposes hardware-accelerated split-phase **asynchronous barriers** (`cuda::barrier<cuda::thread_scope_block>`): a thread calls `token = bar.arrive()` to signal readiness, keeps executing independent register/ALU work while slower warps or `cuda::memcpy_async` transfers finish, and blocks only when it reaches `bar.wait(std::move(token))`. Using **Cooperative Groups** (`#include <cooperative_groups.h>`), you can express barrier scopes cleanly without hardcoded `__syncthreads()`: `this_thread_block().sync()` for a whole CTA, `tiled_partition<32>(block).sync()` for sub-block warps, or `this_cluster().sync()` (`barrier_arrive()` / `barrier_wait()`, CC 9.0+) to synchronize all blocks co-scheduled inside a Thread Block Cluster.

## The race it prevents

Without the barrier thread *t* may read slot *t+1* before thread *t+1* has written it. Three hazard names:
- **RAW** (read-after-write): read too early.
- **WAR** (write-after-read): overwrite a slot someone has not read yet. This is why tiled loops have a *second* barrier before loading the next tile.
- **WAW** (write-after-write): two threads write one slot with no order.

## The divergent barrier bug

Every thread of the block must reach the same `__syncthreads()`. If it sits inside an `if` that only some threads enter, the others never arrive. The behaviour is undefined: on hardware it can hang the kernel; in the simulator it is reported as a divergent-barrier diagnostic.

```cuda
if (idx < n) {            // BUG: threads with idx >= n skip the barrier
    tile[t] = in[idx];
    __syncthreads();
}
```
The fix is structural: keep *all* threads alive, **guard the loads and stores, not the barrier**.
```cuda
tile[t] = (idx < n) ? in[idx] : 0.0f;   // every thread participates
__syncthreads();
```
An early `return` for out-of-range threads before a barrier is the same bug in disguise.

::figure divergent-barrier-race | Why __syncthreads() must not live inside partial branches: skipping threads never arrive at the barrier (hanging the CTA), whereas guarding loads keeps every thread on the barrier path.

## Pitfalls

- **Putting __syncthreads() inside an if.** Threads that skip the branch never arrive, which is undefined behaviour and can hang the kernel on hardware. Guard the loads and stores, and keep the barrier outside the condition.
- **Returning early before a barrier.** Out-of-range threads that return before the barrier cause the same divergent-barrier bug. Let every thread reach the barrier and pad the out-of-range values instead.
- **Overwriting a tile while others still read the old one.** Without a barrier before the overwrite, a fast thread can clobber a slot a slow thread has not read yet. Put a barrier before loading the next tile.
- **Two threads writing one shared slot.** Two writes with no order (WAW) leave an unpredictable value. Give each thread its own slot, or combine the writes with an atomic.

## Check yourself

1. Why does the tiled matmul loop need a barrier both after loading *and* before loading the next tile?
2. Can `__syncthreads()` synchronize two different blocks?
3. Rewrite the buggy snippet above so out-of-range threads still reach the barrier.

<details class="answers">
<summary>Show answers</summary>

1. first: RAW (tiles loaded), second: WAR (before overwriting).
2. No.
3. `tile[t] = (idx < n) ? in[idx] : 0; __syncthreads();`

</details>

## Practice

[CU-048 Bug Hunt: Shared-Memory Race](problem:CU-048) · [CU-050 Bug Hunt: Divergent Barrier](problem:CU-050)
