# Memory and Parallelism

One GPU is often not enough. A model may be too big to hold, or a batch too slow to process. This chapter covers the ways to split the work: reuse results you already computed, trade compute for memory, split the batch, split the model, and split the sequence. Each option needs communication between GPUs, and the cost of that communication decides which one to use.

## Reuse what you already computed

During generation, a transformer makes one new token at a time. Without a cache, each step recomputes the keys and values for every earlier token. With a **KV-cache**, the keys and values are stored, and each step computes only the new token's.

Count the projections. With a prompt of $P = 100$ tokens and $N = 10$ new tokens, the naive approach does $\sum_{i=1}^{N}(P + i) = NP + N(N+1)/2 = 1055$ token projections. The cached approach does $P + N = 110$. The ratio is about $9.6$. The naive work grows with $N^2$ and the cached work grows with $N$, so the gap widens for longer outputs.

_Practice:_ [KV-Cache for Autoregressive Generation](problem:systems-distributed-kv-cache-autoregressive-generation)

_Practice:_ [Benchmark: With vs Without Cache](problem:systems-distributed-benchmark-with-vs-without-cache)

## Trade compute for memory

A backward pass needs the activations of every layer. Storing them costs memory. **Gradient checkpointing** keeps only a few activations and recomputes the rest during backward. For a network with 4 layers, storing everything keeps 5 arrays, and checkpointing keeps 1. The cost is one extra forward pass per training step. This is a memory-for-time trade, the reverse of the KV-cache.

_Practice:_ [Gradient Checkpointing: Recompute Activations in Backward Instead of Storing Them](problem:systems-distributed-gradient-checkpointing)

## Data parallelism

Data parallelism gives each of $K$ workers a shard of the batch. Each computes a gradient on its shard, and the gradients are averaged. When the shards are equal in size, the average equals the full-batch gradient.

For the linear model $X w \approx y$ with $X = [[1, 2], [3, 4], [5, 6], [7, 8]]$, $y = [1, 2, 3, 4]$ and $w = 0$, the full gradient is $[-25, -30]$. Two shards of two rows each give local gradients whose average is also $[-25, -30]$.

Equal shard sizes are a real requirement. Uneven shards bias the average, which is why distributed samplers pad or split batches evenly.

Two PyTorch APIs do this. `torch.nn.DataParallel` runs in one process, copies the model every step, and gathers results on GPU 0. `DistributedDataParallel` runs one process per GPU and averages gradients with an all-reduce. For $n$ GPUs, `DataParallel` communicates $2(n-1)s$ values per step for a gradient of size $s$, and `DistributedDataParallel` communicates $\tfrac{2(n-1)}{n} s$. The ratio is $n$. With 4 GPUs, `DataParallel` moves four times as much data.

_Practice:_ [Data Parallelism: A Toy Example Splitting a Batch Across Simulated Workers](problem:systems-distributed-data-parallelism-gradient-averaging)

_Practice:_ [Note: torch.nn.DataParallel vs DistributedDataParallel, What the Real APIs Do Differently](problem:systems-distributed-dataparallel-vs-distributeddataparallel)

## Collectives

Every method below depends on a few collective operations. Take three workers, each holding a 3-number vector: $[1, 2, 3]$, $[4, 5, 6]$ and $[7, 8, 9]$.

- **All-reduce** gives every worker the sum: $[12, 15, 18]$ on all three.
- **All-gather** gives every worker all the pieces. If worker 1 holds $[1]$, worker 2 holds $[2]$ and worker 3 holds $[3]$, each ends with $[1, 2, 3]$.
- **Reduce-scatter** sums first, then splits the sum into three chunks. Worker 1 keeps $[12]$, worker 2 keeps $[15]$ and worker 3 keeps $[18]$. Concatenating the chunks rebuilds the all-reduce result.

Real libraries use bandwidth-efficient versions, such as the ring all-reduce, but the results are the same.

_Practice:_ [All-Reduce, All-Gather and Reduce-Scatter: The Collectives Distributed Training Is Built From](problem:systems-distributed-collective-communication-primitives)

## Sharding the training state

In DDP every GPU holds a full copy of the parameters, the gradients and the optimizer state. With Adam, optimizer state is 12 bytes per parameter in fp32 (a master copy, momentum and variance). The parameters and gradients are 2 bytes each in fp16.

For $\Psi = 10^9$ parameters on $N = 8$ GPUs, the per-GPU memory is:

- Stage 0 (plain DDP): $(2 + 2 + 12) \times 10^9 = 16$ GB.
- Stage 1 (shard optimizer state): $4$ GB plus $12/8 = 1.5$ GB, or $5.5$ GB.
- Stage 2 (also shard gradients): $2$ GB plus $14/8 = 1.75$ GB, or $3.75$ GB.
- Stage 3 (also shard parameters, as in FSDP): $16/8 = 2$ GB.

Sharding trades memory for communication. Parameters must be gathered before each layer runs.

_Practice:_ [Note: FSDP / ZeRO, Sharding Optimizer State and Parameters Across GPUs](problem:systems-distributed-zero-optimizer-state-sharding)

## Pipeline parallelism

A model too deep for one GPU can be cut between layers. Each GPU runs one stage. To keep them busy, the batch is split into $m$ microbatches that flow through the stages.

With $p$ stages, the first and last stages sit idle at the start and end. The **bubble fraction** is $(p-1)/(p-1+m)$. For $p = 4$ and $m = 8$, the bubble is $3/11 = 0.273$, so only $73\%$ of the time is useful. With $m = 32$ it falls to $3/35 = 0.086$. More microbatches shrink the bubble, at the cost of more memory for stored activations.

_Practice:_ [Note: Model/Pipeline Parallelism: Why Frontier Training Needs It, and What It Costs](problem:systems-distributed-pipeline-parallelism-bubble-fraction)

## Tensor and sequence parallelism

Pipeline parallelism cuts between layers. **Tensor parallelism** cuts inside a layer. Take $x = [1, 2, 3, 4]$ and $W = [[1, 2], [3, 4], [5, 6], [7, 8]]$, so $xW = [50, 60]$.

- **Row-parallel**: split the input and the rows of $W$ across two GPUs. Each computes a partial result, $[7, 10]$ and $[43, 50]$, and the partials are summed to $[50, 60]$.
- **Column-parallel**: split the columns of $W$. Each GPU computes its own outputs, $50$ and $60$, and they are concatenated.

Attention is harder to split, because softmax needs the maximum over the whole row. **Sequence parallelism**, such as ring attention, processes chunks of keys and values in turn. It keeps a running maximum and rescales earlier sums when the maximum changes. For scores $[1, 2, 3, 4]$, values $[10, 20, 30, 40]$, and two chunks, this online rescaling gives $34.927$, the same as full softmax attention.

_Practice:_ [Note: Tensor Parallelism, Splitting One Layer's Matmul Across GPUs](problem:systems-distributed-tensor-parallel-matmul)

_Practice:_ [Note: Sequence/Context Parallelism, Splitting One Long Sequence Across GPUs](problem:systems-distributed-ring-attention-online-softmax)

## Common mistakes

- **Using unequal shards.** The average then differs from the full-batch gradient. Split the batch evenly.
- **Ignoring communication.** The gradient all-reduce grows with model size. Compare its time with the compute time.
- **Reading `DataParallel` as a faster `DistributedDataParallel`.** It is a different design, and it is slower as GPUs grow.
- **Ignoring the pipeline bubble.** With few microbatches, most of the time is idle.
- **Summing partial softmax results directly.** Each chunk's sum must be rescaled to the shared maximum first.

## Check yourself

1. With $P = 50$ and $N = 5$, how many projections does the naive generation need, and how many does the cache need?
2. Why does gradient checkpointing increase compute but reduce memory?
3. For 2 GPUs and a gradient of size $s$, how much does `DataParallel` communicate compared with `DistributedDataParallel`?
4. A pipeline has $p = 8$ stages and $m = 16$ microbatches. What is the bubble fraction?
5. In row-parallel linear layers, why must the partial outputs be summed?

<details class="answers">
<summary>Show answers</summary>

1. Naive: $NP + N(N+1)/2 = 250 + 15 = 265$. Cache: $P + N = 55$.
2. Checkpointing discards activations and recomputes them in backward, so there is one extra forward pass.
3. `DataParallel`: $2(2-1)s = 2s$. `DistributedDataParallel`: $\tfrac{2(2-1)}{2}s = s$. `DataParallel` moves twice as much.
4. $(8-1)/(8-1+16) = 7/23 = 0.304$.
5. Each GPU has only part of the input dimension, so its output is a partial sum. The full result is the sum of all partials.

</details>
