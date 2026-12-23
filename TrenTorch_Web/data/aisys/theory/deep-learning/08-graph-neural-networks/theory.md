# Graph Neural Networks

A graph is a set of nodes joined by edges, such as users and their friendships, or atoms and their bonds. A **graph neural network (GNN)** learns a vector for each node by letting nodes pass information to their neighbours. This chapter covers the main designs: spectral convolutions, message passing, sampling, attention, knowledge graphs, and the over-smoothing limit.

## Aggregating neighbours: the GCN layer

The core step is to replace each node's features with a weighted sum of its neighbours' features. The **graph convolutional network (GCN)** scales each neighbour by $1/\sqrt{d_i d_j}$, where $d$ is the number of edges at a node:

$$h_i^{(l+1)} = \sigma\left(W^{(l)} \sum_{j \in \mathcal{N}(i)} \frac{h_j^{(l)}}{\sqrt{d_i d_j}}\right)$$

The degree scaling stops high-degree nodes from dominating. Take a path graph $0 - 1 - 2$ with features $h_0 = [1, 0]$, $h_1 = [0, 1]$ and $h_2 = [1, 1]$. Node 1 has degree 2, and its neighbours 0 and 2 have degree 1. Each neighbour gets weight $1/\sqrt{2 \cdot 1} = 0.7071$. The sum is $0.7071 \cdot [1, 0] + 0.7071 \cdot [1, 1] = [1.4142, 0.7071]$. The weight matrix $W$ then maps this to the output. The original GCN paper adds a self-loop to each node. This example leaves it out to match the formula above.

The GCN uses only one hop per layer, so $k$ layers reach nodes $k$ hops away.

A **Chebyshev** convolution applies a polynomial of the graph Laplacian instead of a single hop. It uses the recurrence $T_0 = 1$, $T_1 = x$, and $T_k = 2xT_{k-1} - T_{k-2}$. At $x = 0.5$ the second term is $T_2 = 2(0.5)(0.5) - 1 = -0.5$. Higher-order terms reach further across the graph, and the recurrence avoids a full eigendecomposition.

A **Laplacian positional encoding** uses eigenvectors of $L = D - A$ as node features, so nodes know their place in the graph. For the path above, $L$ has eigenvalues $0, 1, 3$. The eigenvector for eigenvalue 1 is $[-0.7071, 0, 0.7071]$ up to sign. Eigenvectors have a sign ambiguity, so good encodings randomize or fix the sign during training.

_Practice:_ [Graph Convolutional Network](problem:dl-graph-gcn), [Chebyshev Graph Convolution](problem:dl-graph-chebyshev) and [Laplacian Positional Encoding](problem:dl-graph-laplacian-pe)

## Message passing, GIN and readout

Most GNNs fit one pattern. Each node sends a **message** to each neighbour, the messages are **aggregated**, and the node **updates** its own vector:

$$m_i = \sum_{j \in \mathcal{N}(i)} f(h_i, h_j) \qquad h_i' = g(h_i, m_i)$$

The **graph isomorphism network (GIN)** picks a sum aggregator and an MLP update:

$$h_i' = \text{MLP}\left((1 + \epsilon) h_i + \sum_{j \in \mathcal{N}(i)} h_j\right)$$

For node 1 above with $\epsilon = 0$, the sum is $[0, 1] + [1, 0] + [1, 1] = [2, 2]$. A sum keeps counts, so a node with three neighbours differs from one with two. A mean or max would not. The **Weisfeiler-Lehman (WL) test** shows why this matters. It repeatedly gives each node a new label built from its own label and the sorted labels of its neighbours. On the path $0 - 1 - 2$, starting from equal labels, nodes 0 and 2 keep one label and node 1 gets a different one after a single round. GIN is at most as strong as the WL test. With a sum aggregator and an injective MLP it matches the test's power.

A **readout** turns node vectors into one graph vector. For the three nodes above, the sum is $[2, 2]$, the mean is $[0.6667, 0.6667]$ and the max is $[1, 1]$. The readout must not depend on node order. Sum and mean are the most common.

_Practice:_ [Message Passing Framework](problem:dl-graph-message-passing), [Graph Isomorphism Network](problem:dl-graph-gin), [Graph Readout](problem:dl-graph-readout) and [Weisfeiler-Lehman Test](problem:dl-graph-weisfeiler-lehman)

## Sampling: GraphSAGE and random walks

A hub node can have millions of neighbours. **GraphSAGE** samples a fixed number of neighbours for each node and aggregates them. With neighbours 0 and 2 sampled for node 1, the mean is $[1, 0.5]$. Sampling keeps the cost per node fixed, so it can run on very large graphs.

**DeepWalk** learns embeddings without labels. It runs short random walks, such as a walk of length 5 starting at node 0, and treats each walk as a sentence of node names. A skip-gram model then learns vectors so nodes that appear near each other in walks get similar vectors.

**node2vec** biases the walk. From node $v$ that came from node $t$, each neighbour $x$ gets weight $1/p$ if $x = t$ (a return), $1$ if $x$ is also a neighbour of $t$, and $1/q$ otherwise. With $p = 2$ and $q = 0.5$ and neighbours $\{0, 2\}$ of node 1 when we came from 0, node 0 gets weight $0.5$ and node 2 gets weight $2$. The probabilities are $0.2$ and $0.8$. A large $p$ discourages going back. A small $q$ pushes the walk outward.

_Practice:_ [GraphSAGE](problem:dl-graph-graphsage), [DeepWalk](problem:dl-graph-deepwalk) and [node2vec](problem:dl-graph-node2vec)

## Attention over neighbours

A **graph attention network (GAT)** learns how much each neighbour should count. It scores each pair of nodes, then applies a softmax over the neighbours of each node. Take two neighbours with raw scores $1$ and $2$. The weights are $e^1/(e^1 + e^2) = 0.2689$ and $0.7311$. The output is the weighted sum of the transformed neighbour features. Unlike GCN, the weights depend on the features, not only on the degrees.

_Practice:_ [Graph Attention Network](problem:dl-graph-gat)

## Knowledge graphs: TransE and link prediction

A knowledge graph stores facts as triples (head, relation, tail), such as (Paris, capital_of, France). **TransE** learns embeddings so that $h + r \approx t$ for true triples. The energy is $\|h + r - t\|$, and lower is better. With $h = [0.2, 0.5]$ and $r = [0.3, -0.1]$, the tail $t = [0.5, 0.4]$ gives energy 0. The tail $t = [0.9, 0.4]$ gives energy 0.4.

**Link prediction** scores whether two nodes should be connected. The dot product of $u = [1, 2]$ and $v = [3, -1]$ is 1. The Euclidean distance is $\sqrt{13} = 3.6056$, and cosine similarity is $1/\sqrt{50} = 0.1414$. Each scorer ranks candidate edges, and the top ones are predicted links.

_Practice:_ [TransE](problem:dl-graph-transe) and [Link Prediction](problem:dl-graph-link-prediction)

## Over-smoothing: when deep GNNs blur

Each GCN-style layer averages neighbours. After many layers every node holds an average of the whole connected component, and nodes stop being distinguishable. This is **over-smoothing**.

Simulate it with a random walk matrix $P = D^{-1}(A + I)$ on the path above, starting with a signal at node 0. After 1 step the values are $[0.5, 0.3333, 0]$ and their variance is $0.0432$. After 2 steps the variance is $0.0105$. After 5 steps it is $0.00016$, and after 10 steps it is below $10^{-6}$, so all three nodes look the same. The fixes are residual connections, a small number of layers, and keeping a node's own features separate from its neighbours'.

_Practice:_ [Over-smoothing in GNNs](problem:dl-graph-over-smoothing)

## Common mistakes

- **Using a dense adjacency for a large graph.** An $N \times N$ matrix is too big past tens of thousands of nodes. Store edges as a sparse list, and sample neighbours for large graphs.
- **Forgetting self-loops in GCN.** Without them a node's own features are dropped in each layer. Add the identity to the adjacency matrix.
- **Using a mean readout to count nodes.** Mean hides size, so graphs of different sizes can look the same. Use sum when counts matter.
- **Ignoring the sign of eigenvectors.** Laplacian encodings flip sign between runs. Randomize the sign during training.
- **Stacking many GNN layers and expecting more reach.** Each layer blurs the features further. Keep the depth small, or add residual links.
- **Treating random walk embeddings as supervised.** DeepWalk and node2vec are unsupervised. They need a downstream classifier or link scorer to be useful.

## Check yourself

1. On the path $0 - 1 - 2$, what GCN weight does node 1 give to neighbour 0 under the formula in this chapter?
2. Why does GIN use a sum over neighbours, not a mean?
3. For node2vec with $p = 4$ and $q = 1$, coming from $t$ to $v$ with neighbours $t$ and $x$ where $x$ is not adjacent to $t$, what are the unnormalized weights for $t$ and $x$?
4. Two neighbours have raw attention scores 0 and 0. What are the GAT weights?
5. TransE gives $h = [1, 1]$, $r = [0, 1]$, and $t = [1, 2]$. What is the energy?

<details class="answers">
<summary>Show answers</summary>

1. $1/\sqrt{d_1 d_0} = 1/\sqrt{2 \cdot 1} = 0.7071$.
2. A sum keeps the number of neighbours, so nodes with different degrees get different vectors. A mean removes that count.
3. The weight for $t$ is $1/p = 0.25$. The weight for $x$ is $1/q = 1$, since $x$ is not adjacent to $t$.
4. Each gets $0.5$, since $e^0 / (e^0 + e^0) = 0.5$.
5. $h + r = [1, 2]$ and $t = [1, 2]$, so the energy is $\|[0, 0]\| = 0$.

</details>
