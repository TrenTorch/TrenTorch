# Semi-Supervised Learning

Labels are often the expensive part of machine learning. A team may have 500 labeled images and 500,000 unlabeled ones. Semi-supervised learning uses both. The unlabeled rows do not give answers, but they show where the data is dense, how the points group, and where a boundary is likely to pass. This only helps when the data has the structure the method assumes. If that assumption is wrong, the unlabeled rows can make the model worse.

## When unlabeled data helps

Most methods rest on one of three assumptions. The cluster assumption says points in the same dense group share a label. The smoothness assumption says nearby points have similar labels. The low-density assumption says the boundary should pass through empty regions, not through dense clouds. Each method in this chapter leans on one of them. Before trusting any of them, check that the assumption holds on a sample of labeled data.

## Mixtures with clamped labels

Semi-supervised EM fits a Gaussian mixture to labeled and unlabeled points together. In the E-step, an unlabeled point gets a responsibility for each component, as in ordinary EM. A labeled point is clamped: its label is treated as a fact, so its responsibility is 1 for its own class and 0 for the others. This is what lets a few labels steer the whole mixture.

Worked example. Components sit at means 0 and 4 with equal weights and unit spread. An unlabeled point at $x = 2$ sits exactly between them, so its responsibilities are $0.5$ and $0.5$. A labeled point at 4 with label 1 has responsibilities $[0, 1]$ no matter where the means are. If the Gaussian guess is wrong, the model keeps reinforcing its own errors on the unlabeled points.

_Practice:_ [Semi-supervised E-step for a Gaussian mixture](problem:semi-supervised-e-step)

## Label propagation on a graph

Build a graph where each point links to its nearest neighbours. Put the known labels on the seed nodes, then let labels spread along the edges. The update is $F = (1 - \alpha)(I - \alpha S)^{-1} Y$, where $S$ is the normalized adjacency matrix and $Y$ holds the seed labels. The parameter $\alpha$ sets how far labels travel. Small $\alpha$ keeps each node near its seed. Large $\alpha$ lets labels diffuse.

Worked example. Three nodes form a chain $0 - 1 - 2$. Node 0 is seeded as class A and node 2 as class B, and node 1 is unlabeled. With $\alpha = 0.5$, node 1 receives the same score from both ends, so its normalized scores are $0.5$ and $0.5$. After each row is normalized to sum to 1, node 0 gets $0.875$ for class A, and node 2 gets $0.875$ for class B.

The graph must be useful. A component with no seeds gets no signal and scores zero everywhere. Count such nodes before you trust the output.

_Practice:_ [Label propagation on a similarity graph](problem:semi-supervised-label-propagation)

## Self-training and co-training

Self-training trains a model, labels the unlabeled points it is most confident about, adds them to the training set, and repeats. The risk is that a wrong pseudo-label becomes training data. Co-training avoids some of this by training two classifiers on two different views of the same example, such as page text and link text. Each classifier labels points for the other. A pseudo-label is accepted only when the views agree and both are confident.

That rule is conservative. It throws away cases where one view is probably wrong, so each round yields fewer labels. Start with a high threshold, and lower it only when too few labels are accepted. Co-training also depends on the two views being independent given the class, which is hard to verify.

_Practice:_ [Choosing pseudo-labels in co-training](problem:semi-supervised-co-training-selection)

## Margins and low-density boundaries

A transductive SVM adds a penalty on the unlabeled points. The penalty is a hinge on $|f(x)|$, where $f$ is the score. It pushes unlabeled points out of the margin, whatever their label. Take an unlabeled point with score 0. Its penalty is $\max(0, 1 - 0) = 1$, which is large. A boundary that cuts through a dense unlabeled cloud pays this cost many times.

With the unlabeled weight set to zero, the objective is an ordinary SVM on labeled points. The objective is not convex, so training can stop at a poor local minimum. Use it as a diagnostic. If adding unlabeled points makes the boundary cut through dense regions, the low-density assumption probably fails for your data.

_Practice:_ [Semi-supervised SVM objective with unlabeled hinge](problem:semi-supervised-s3vm-objective)

## Seeded clustering

Seeded k-means starts each cluster from the mean of its labeled seeds. The seeded points never move. The unlabeled points are assigned and updated as in ordinary k-means. Because the seeds fix which cluster is which, the output clusters already have names.

A bad seed can drag its whole cluster toward the wrong region. Pick seeds that are typical of their class, not borderline cases. Check the result on a held-out set of labeled points. If the clusters do not match those labels, the clusters probably do not match your classes.

_Practice:_ [Seeded k-means with fixed seed points](problem:semi-supervised-seeded-kmeans)

## Common mistakes

- **Trusting a mixture when the classes are not elliptical.** Plot the labeled classes first. If they look curved or uneven, use a graph or self-training method.
- **Ignoring disconnected graph components.** Unseeded components score zero. Count them and add seeds or fix the graph.
- **Accepting every pseudo-label.** One wrong round can compound. Keep a threshold and measure pseudo-label accuracy on held-out labels.
- **Evaluating on the training set.** Score the model on labeled rows that were hidden from the method.
- **Choosing $\alpha$ or the unlabeled weight by training fit.** Tune them on a validation split of labeled data.

## Check yourself

1. What does it mean to clamp a labeled point in the E-step?
2. A chain has seeds at both ends and an unlabeled middle node with $\alpha = 0.5$. Why does the middle node get equal scores?
3. Why do co-training selection rules require both views to agree?
4. What does the hinge on $|f(x)|$ do for an unlabeled point with score 0?
5. Why does seeded k-means give the clusters their names?
6. Your mixture model does worse with the unlabeled data than with labels alone. What is the likely cause?

<details class="answers">
<summary>Show answers</summary>

1. Its responsibility is fixed at 1 for its own class and 0 for the others, so its label is treated as known instead of estimated.
2. The chain is symmetric, and the two seeds have the same strength, so the middle node is pulled equally from both sides.
3. Agreement of two independent views makes a pseudo-label more likely to be right. A disagreement is a sign that at least one view is wrong.
4. It adds a large penalty ($1$ at score 0), which pushes the unlabeled point away from the boundary.
5. Each cluster starts from and keeps its labeled seeds, so the seed labels decide which cluster is which.
6. The Gaussian assumption is probably wrong for these classes, so the unlabeled points reinforce the model's own mistakes.

</details>
