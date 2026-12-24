# Clustering Algorithms, Manifolds and Distances

The previous chapter covered K-Means, mixtures and the basic scores. This chapter covers other ways to find groups, ways to shrink data to a few useful axes, and the distance functions that every method depends on. Each method makes a different assumption about what a cluster looks like. Knowing the assumption tells you when a method will fail.

## Better starts and robust centers

K-Means can land in a bad local optimum when its first centers are unlucky. k-means++ picks each new center with probability proportional to its squared distance from the centers chosen so far. Worked example. Points at $0$, $1$ and $10$, with the first center at 0. The squared distances are $0$, $1$ and $100$. So the next center is $1$ with probability $1/101 \approx 0.0099$, and $10$ with probability $100/101 \approx 0.990$. The start is spread out.

A single outlier can drag a K-Means center far away. Take the points $1, 2, 3, 4, 100$. Their mean is $22$, which sits near none of the first four. K-medoids uses a real data point as the center, the medoid that minimizes total distance to the rest of its cluster. Here the medoid is $3$, with total distance $101$.

Fuzzy c-means gives soft memberships instead of hard labels. With $m = 2$ and distances 1 and 3 to two centers, the memberships are $0.9$ and $0.1$. The parameter $m$ controls the softness: values near 1 give nearly hard labels.

_Practice:_ [k-means++ initialization](problem:unsupervised-kmeans-plus-plus-init), [k-medoids (alternating)](problem:unsupervised-k-medoids), [Fuzzy c-means](problem:unsupervised-fuzzy-c-means)

## Clusters by density and graphs

Mean shift treats the data as a density landscape. Each point climbs toward the nearest peak, using a kernel-weighted average of nearby points. The bandwidth sets how smooth the landscape is. Peaks closer than about one bandwidth merge into one cluster. The number of clusters comes from the data, not from a setting.

Spectral clustering uses the graph of similarities. It takes the eigenvectors of a normalized graph Laplacian with the smallest eigenvalues, then runs K-Means on those coordinates. Groups that are weakly linked to the rest become easy to separate. This handles shapes such as two interlocking rings, which K-Means cannot split.

Affinity propagation does not take a number of clusters either. Points send messages to one another about who should be their exemplar. A preference value controls how many exemplars appear. OPTICS orders points by reachability instead of cutting at one radius. A jump in the reachability plot marks the boundary between dense regions of different densities, which DBSCAN with a single `eps` cannot represent.

_Practice:_ [Mean shift clustering](problem:unsupervised-mean-shift), [Spectral clustering](problem:unsupervised-spectral-clustering), [Affinity propagation](problem:unsupervised-affinity-propagation), [OPTICS ordering](problem:unsupervised-optics)

## Summaries for large data and prototypes

BIRCH reads a large dataset once and keeps a small summary, a clustering feature, for each group of points. A clustering feature stores the count, the linear sum and the sum of squares. Two summaries merge by adding those three values, so the tree grows as the stream arrives.

LVQ1 is a prototype classifier. It keeps a few labeled prototypes per class. For each example, the nearest prototype moves toward the example if the labels match, and away from it if they do not. Take a prototype at $(0, 0)$ and an example at $(2, 2)$ with learning rate $0.1$. If the labels match, the prototype moves to $(0.2, 0.2)$. If they differ, it moves to $(-0.2, -0.2)$. A few dozen prototypes per class can be stored and read easily.

_Practice:_ [BIRCH clustering features](problem:unsupervised-birch-clustering-feature), [LVQ1 prototype update](problem:lvq1-prototype-update)

## Linear projections: PCA and friends

Principal component analysis finds directions of maximum variance. The explained variance ratio of each component comes from the singular values. Take a centered matrix with singular values 3 and 1. The squared values are 9 and 1, so the components explain $0.9$ and $0.1$ of the variance.

Truncated SVD keeps the top $k$ singular values and drops the rest. It is the best rank-$k$ approximation. Take singular values 5, 3 and 1, and keep two. The Frobenius error is exactly 1, the dropped value. Truncated SVD skips centering, which keeps it useful for sparse text matrices.

ZCA whitening makes features uncorrelated with unit variance, and it rotates the result as little as possible. Gaussian random projection multiplies the data by a random matrix scaled by $1/\sqrt{k}$. The Johnson-Lindenstrauss lemma says that pairwise distances survive this step with high probability, so the cost is low.

_Practice:_ [PCA explained variance ratio](problem:manifold-pca-explained-variance-ratio), [Truncated SVD](problem:manifold-truncated-svd), [ZCA whitening](problem:manifold-zca-whitening), [Gaussian random projection](problem:manifold-random-projection)

## Curved structure: kernel PCA, MDS, Isomap and LLE

Linear methods miss curved shapes such as a rolled sheet. Kernel PCA runs PCA in a feature space defined by a kernel, so the curves can become straight there. With a linear kernel it reduces exactly to ordinary PCA, which makes a good check.

Classical multidimensional scaling takes only a matrix of pairwise distances and returns coordinates. It squares and double-centers the distances, then takes the top eigenvectors. Isomap changes the distances first. It replaces each straight distance with the shortest path through a neighbour graph, which approximates distance along the surface. Then it applies MDS. Locally linear embedding (LLE) takes a different route. It writes each point as a weighted sum of its neighbours, then finds a low-dimensional layout that keeps the same weights.

All of these can fail when the neighbour graph is disconnected or too sparse. Check the graph before you trust the layout.

_Practice:_ [Kernel PCA](problem:manifold-kernel-pca), [Classical MDS](problem:manifold-classical-mds), [Isomap](problem:manifold-isomap), [Locally linear embedding](problem:lle-weights-and-embedding)

## Distances and metrics

Every nearest-neighbour method depends on the distance. The Minkowski distance has one parameter $p$. For points $(0, 0)$ and $(3, 4)$, the Manhattan distance ($p = 1$) is 7, the Euclidean distance ($p = 2$) is 5, and the Chebyshev limit is 4. The same nearest neighbour can change with $p$.

Mahalanobis distance uses the data's covariance, so it measures distance in units of spread. Take covariance $\text{diag}(4, 1)$. A difference of $(2, 0)$ has Euclidean length 2 and Mahalanobis distance 1. A difference of $(0, 2)$ also has Euclidean length 2, but its Mahalanobis distance is 2, because the second axis has a smaller spread.

Metric learning goes further and trains an embedding. A contrastive loss pulls similar pairs together and pushes dissimilar pairs apart until they clear a margin. Pairs past the margin stop contributing, so training focuses on the confusing pairs.

_Practice:_ [Minkowski distance](problem:distance-minkowski), [Mahalanobis distance](problem:distance-mahalanobis), [Contrastive loss for a pair of embeddings](problem:metric-contrastive-loss)

## Common mistakes

- **Using Euclidean distance on features with different units.** Scale the features, or use Mahalanobis distance when the covariance matters.
- **Trusting a manifold layout without checking the graph.** A disconnected neighbour graph gives a meaningless unfolding. Check connectivity first.
- **Starting K-Means from random points only.** Use k-means++ to spread the first centers.
- **Using a mean where a medoid is needed.** An outlier moves the mean. Use k-medoids when outliers are common.
- **Using PCA on curved data and calling it done.** PCA keeps the straight directions only. Try kernel PCA or Isomap when the shape curves.

## Check yourself

1. In k-means++, why can a point already chosen as a center never be picked again?
2. Why is the medoid of $1, 2, 3, 4, 100$ more useful than the mean?
3. Two points are equally far in Euclidean distance. Why can their Mahalanobis distances differ?
4. What is the Frobenius error of a rank-2 truncated SVD of a matrix with singular values 4, 2 and 1?
5. Why does a linear kernel in kernel PCA give the same result as ordinary PCA?
6. What does the Minkowski distance become when $p = 1$, and why is it called Manhattan?

<details class="answers">
<summary>Show answers</summary>

1. Its distance to the nearest chosen center is zero, so its selection weight is zero.
2. The medoid is an actual data point, so one outlier cannot pull it away. The mean here is 22, far from most of the points.
3. Mahalanobis distance divides each direction by its spread. Two points on different axes of a correlated or unequal cloud can have different scaled distances.
4. The error is the dropped singular value, which is 1.
5. Its kernel matrix is the dot product, so the centered kernel eigenproblem is the same as the PCA eigenproblem.
6. It becomes the sum of absolute coordinate differences. It is called Manhattan because it measures distance along a grid of city blocks.

</details>
