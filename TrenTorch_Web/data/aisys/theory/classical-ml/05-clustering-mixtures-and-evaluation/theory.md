# Clustering, Mixtures and Evaluation

Unsupervised learning has no labels. The model must find structure in the inputs alone. Clustering groups similar points. Dimensionality reduction finds a smaller set of useful directions. Anomaly detection flags points that do not fit. The hard part is judging the result, since there is no answer key. This chapter covers the main clustering methods and the scores used to judge them.

## Hard clusters with K-Means

K-Means alternates two steps. The assignment step gives each point to its nearest centroid. The update step moves each centroid to the mean of its points. Repeat until nothing moves.

Worked example. Points $(0, 0)$, $(1, 0)$, $(10, 0)$ and $(11, 0)$ with centroids $(0, 0)$ and $(10, 0)$. The assignments are $[0, 0, 1, 1]$. The new centroids are $(0.5, 0)$ and $(10.5, 0)$. The inertia, the sum of squared distances to the centroids, is $0.25 \times 4 = 1.0$. Each step can only lower the inertia, so the loop always settles, though possibly at a local optimum. Good starting centroids matter, which is why k-means++ spreads the first centers apart.

If a cluster ends up empty, its centroid stays where it was. Averaging zero points has no answer.

_Practice:_ [K-Means: assignment step](problem:unsupervised-kmeans-assignment), [K-Means: centroid update](problem:unsupervised-kmeans-centroid-update)

## Soft clusters with mixtures and EM

A Gaussian mixture model says each cluster is a Gaussian cloud, with its own mean, spread and weight. Instead of a hard label, each point gets a responsibility for each cluster, the probability that this cloud produced the point. Take two one-dimensional clusters at 0 and 4, each with standard deviation 1 and equal weights. A point at $x = 0$ has responsibility $0.9997$ for the first cluster. A point at $x = 2$ sits exactly between them, so its responsibility is $0.5$.

K-Means is the limit of this model where each cloud shrinks to a point and each responsibility becomes 0 or 1.

The expectation-maximization (EM) algorithm fits the mixture. The E-step computes the responsibilities with the current parameters. The M-step sets each mean, variance and weight to the responsibility-weighted average. The likelihood of the data never decreases across these steps.

_Practice:_ [Gaussian Mixture Clustering](problem:unsupervised-gaussian-mixture), [Stretch: EM Algorithm](problem:unsupervised-em-algorithm)

## Density, trees and outliers

K-Means and mixtures need the number of clusters. DBSCAN does not. It defines a core point as one with at least `min_samples` points within distance `eps`. Clusters grow outward from core points, and points that reach no core point are labeled noise. Take four points within 0.5 of each other and one point at $(10, 10)$. With `eps = 1` and `min_samples = 3`, the group is a cluster and the far point is noise.

Agglomerative hierarchical clustering starts with every point alone. It merges the two closest clusters again and again. The linkage sets what "closest" means. Single linkage uses the closest pair of points, and complete linkage uses the farthest pair. For points $0, 1, 5, 6$ on a line, the last merge of $\{0, 1\}$ with $\{5, 6\}$ happens at distance 4 with single linkage and at distance 6 with complete linkage. Cutting the tree at any height gives a clustering.

An isolation forest is a different kind of tool. It builds random trees with random splits. Outliers get isolated in fewer splits than normal points, so a short average path length means an anomaly.

_Practice:_ [DBSCAN: density-based clustering](problem:unsupervised-dbscan), [Hierarchical clustering: agglomerative merge order](problem:unsupervised-hierarchical-clustering), [Isolation Forest: anomaly detection via random splits](problem:unsupervised-isolation-forest)

## Projection for plots: PCA, t-SNE and UMAP

Principal component analysis (PCA) finds the directions of greatest variance. Center the data, then take the eigenvectors of the covariance matrix with the largest eigenvalues. Each eigenvalue is the variance along its direction, so the explained variance ratio is that eigenvalue over the total.

Worked example. Five points lie almost on a line, $(-2, -1.2)$, $(-1, -0.4)$, $(0, 0)$, $(1, 0.5)$ and $(2, 1.1)$. The first component explains about 99.8 percent of the variance. Projecting onto it gives one number per point.

PCA is linear, so it can miss curved structure. t-SNE and UMAP are nonlinear. They match neighborhood probabilities in the original space and in a 2D or 3D layout, then move the layout points to reduce the mismatch. Their plots are useful for looking at clusters. Distances between far clusters on those plots do not mean much, and the result changes with settings such as perplexity.

_Practice:_ [PCA: projection](problem:unsupervised-pca-projection), [Note: t-SNE and UMAP, nonlinear dimensionality reduction for visualization](problem:unsupervised-tsne-umap)

## Scoring clusters without labels

The silhouette score compares each point's mean distance to its own cluster, $a$, with its mean distance to the nearest other cluster, $b$:

$$s = \frac{b - a}{\max(a, b)}$$

Values near 1 are good, near 0 mean a boundary point, and negative values mean a likely wrong cluster. Take points $0, 1, 5, 6$ with clusters $\{0, 1\}$ and $\{5, 6\}$. The four silhouettes are $0.818$, $0.778$, $0.778$ and $0.818$, so the mean is $0.798$.

Davies-Bouldin compares each cluster's average spread with the distance between centroids, and lower is better. For two tight clusters of three points each, centered at $(0.33, 0.33)$ and $(10.33, 10.33)$, the index is about $0.09$. Calinski-Harabasz is the ratio of between-cluster to within-cluster dispersion, scaled by degrees of freedom, and higher is better. For the same data it is 450.

_Practice:_ [Silhouette score](problem:unsupervised-silhouette-score), [Davies-Bouldin index](problem:unsupervised-clustering-davies-bouldin), [Calinski-Harabasz index](problem:unsupervised-clustering-calinski-harabasz)

## Scoring clusters against labels

When true labels exist, compare the two partitions pair by pair. The Rand index is the fraction of point pairs that both partitions treat the same way, together or apart. Take truth $[0, 0, 1, 1, 2, 2]$ and prediction $[0, 0, 1, 2, 2, 2]$. Of the 15 pairs, 12 agree, so the Rand index is $0.8$.

Random partitions already agree on many pairs, so the adjusted Rand index subtracts the expected agreement. This example gives $0.444$. Normalized mutual information measures how much one labeling tells about the other, scaled to 0 to 1. Here it is $0.740$.

_Practice:_ [Rand index](problem:unsupervised-rand-index), [Adjusted Rand index](problem:unsupervised-clustering-adjusted-rand), [Normalized mutual information](problem:unsupervised-clustering-normalized-mutual-information)

## Common mistakes

- **Choosing $k$ by the lowest inertia.** Inertia always falls as $k$ grows. Look for an elbow, or use silhouette.
- **Feeding unscaled features to K-Means or DBSCAN.** A feature with large numbers dominates distance. Scale first.
- **Reading t-SNE distances as real.** Gaps between clusters in a plot are not meaningful. Judge clusters with a metric.
- **Comparing raw Rand scores across datasets.** Chance agreement changes with the number of clusters. Use the adjusted version.
- **Treating EM's result as the global best.** EM finds a local optimum. Run several random starts and keep the best likelihood.

## Check yourself

1. In K-Means, why can the inertia never increase during the assignment step?
2. A point has responsibilities 0.9 and 0.1 from a mixture. What does that say about the point?
3. What does DBSCAN label a point that has fewer than `min_samples` neighbours within `eps` and is not near any core point?
4. For PCA, how is the explained variance ratio of the first component computed?
5. Why is the silhouette of a singleton cluster set to 0?
6. Why is the adjusted Rand index preferred over the plain Rand index?

<details class="answers">
<summary>Show answers</summary>

1. Each point moves to its nearest centroid, so its squared distance cannot grow. The centroid update then cannot increase the sum either.
2. The point most likely came from the first cluster, but the second is still possible. The mixture shows real ambiguity instead of a forced hard label.
3. Noise. It belongs to no cluster.
4. Divide that component's eigenvalue, the variance along it, by the sum of all eigenvalues.
5. A singleton has no other points in its cluster, so $a$ is undefined. Zero is the standard convention.
6. Plain Rand gives credit for agreement that random partitions reach by chance. The adjusted version subtracts that chance level.

</details>
