# Data Visualization

A chart is a drawing of numbers. Every visible choice, such as bin width, axis start, colour range or shared scale, changes what the reader sees. This chapter covers the common distribution plots, the rules that keep them fair, and how three libraries draw them.

## Showing a distribution

A **histogram** cuts the range of a column into bins and counts the values in each bin. The shape depends on the bin width. Too few bins hide a second peak, and too many bins turn the picture into noise.

Two rules pick a bin count for you. **Sturges' rule** uses only the sample size $n$:

$$k = \lceil \log_2 n \rceil + 1$$

It tends to use too few bins for large or skewed samples. The **Freedman-Diaconis rule** uses the spread instead. It sets the bin width to $h = 2\,\mathrm{IQR} / n^{1/3}$, where the interquartile range $\mathrm{IQR} = Q_3 - Q_1$ ignores the extremes, so outliers do not widen the bins.

Worked example. Take $x = [1, 2, 2, 3, 4, 5, 6, 7, 8, 30]$ with $n = 10$. Sturges gives $\lceil 3.32 \rceil + 1 = 5$ bins. The quartiles are $Q_1 = 2.25$ and $Q_3 = 6.75$, so $\mathrm{IQR} = 4.5$. The width is $2 \cdot 4.5 / 10^{1/3} \approx 4.18$, and the range 29 needs 7 bins.

```python
import numpy as np

def freedman_diaconis_bins(x):
    q1, q3 = np.percentile(x, [25, 75])
    width = 2 * (q3 - q1) / len(x) ** (1 / 3)
    return int(np.ceil((x.max() - x.min()) / width))

print(freedman_diaconis_bins(np.array([1, 2, 2, 3, 4, 5, 6, 7, 8, 30.])))
```

Output: `7`

Counts depend on sample size. A **density** divides each count by $n$ times the bin width, so histograms of different sizes compare fairly.

_Practice:_ [Histogram Bins](problem:data-science-histogram-bins) · [Histograms with hist, Density & Overlays](problem:data-science-matplotlib-histograms)

## Box plots, ECDFs and Q-Q plots

A **box plot** shows five numbers: the minimum, $Q_1$, the median, $Q_3$ and the maximum, with outliers drawn as dots. The box spans $Q_1$ to $Q_3$. Points outside the **fences** $Q_1 - 1.5\,\mathrm{IQR}$ and $Q_3 + 1.5\,\mathrm{IQR}$ are drawn as dots, and each whisker stops at the most extreme point inside its fence.

For the same $x$ as before, the fences are $2.25 - 6.75 = -4.5$ and $6.75 + 6.75 = 13.5$. The value 30 lies outside, so it is a dot. The upper whisker stops at 8.

An **empirical CDF** (ECDF) needs no bin width. For a sample, $\hat{F}(t)$ is the fraction of values at or below $t$. It rises by $1/n$ at each data point. The value where it crosses 0.5 is the median. Two ECDFs on one axis compare two samples directly. The largest vertical gap between them is the Kolmogorov-Smirnov distance.

A **Q-Q plot** checks normality. It pairs each sorted value with the normal quantile for its rank, and normal data lies on a straight line. An S-shape means heavier tails than normal. A curve that bends one way throughout means skew.

_Practice:_ [Box Plot Statistics](problem:data-science-box-plot-statistics) · [Empirical CDF](problem:data-science-ecdf) · [Quantile-Quantile Plots](problem:data-science-quantile-plots)

## Smoothing with a kernel

A **kernel density estimate** (KDE) puts a small bump on every data point and adds the bumps up. The width of each bump is the **bandwidth** $h$:

$$\hat{f}_h(t) = \frac{1}{n h}\sum_{i=1}^{n} K\!\left(\frac{t - x_i}{h}\right)$$

Here $K$ is the bump shape, usually a Gaussian. The bandwidth matters far more than the shape of the bump. Too small a bandwidth gives a spiky curve that follows each point. Too large a bandwidth hides real peaks.

**Silverman's rule of thumb** sets $h = 0.9 \min(s, \mathrm{IQR}/1.34)\, n^{-1/5}$, where $s$ is the sample standard deviation. Worked example. For the same $x$, $s = 8.4696$ and $\mathrm{IQR}/1.34 = 3.358$. The smaller of the two is 3.358, so $h = 0.9 \cdot 3.358 \cdot 10^{-0.2} \approx 1.91$.

Silverman's rule assumes a bell-shaped sample. For two well-separated peaks it over-smooths.

_Practice:_ [Kernel Density Estimation](problem:data-science-kernel-density) · [Distributions: histplot, kdeplot & ecdfplot](problem:data-science-seaborn-distribution-plots)

## Honest charts

Four choices make a chart fair.

- **Start bars at zero.** Bar length encodes the value, so a cut axis exaggerates differences.
- **Share scales across compared panels.** Small multiples need one ruler.
- **Pin the colour scale.** A correlation heatmap should map $-1$ to deep blue, 0 to white and $+1$ to deep red in every chart. If the scale stretches over each matrix's own range, a matrix whose largest value is 0.3 looks as strong as one that reaches 0.95.
- **Use the same bins for overlays.** Compute edges once from the combined data and pass them to both.

A twin axis can make two unrelated curves look correlated, so label the units on both sides.

_Practice:_ [Subplots, Shared Axes & Twin Axes](problem:data-science-matplotlib-subplots-shared-axes) · [Heatmaps & Correlation Matrices](problem:data-science-seaborn-heatmaps-correlation) · [Heatmaps, Colour Scales & Annotations](problem:data-science-plotly-heatmaps-colorscales)

## Building a figure in matplotlib

A matplotlib chart is a tree of objects. A **Figure** is the canvas. It holds one or more **Axes**, each with its own x and y axis. The Axes holds the drawn things: `Line2D` objects for lines, rectangles for bars and collections for scatter points. The object style keeps a handle to each object, so you can change it later.

Bar charts need the positions worked out by hand. Matplotlib places bars at numeric positions 0, 1, 2 and so on, and labels are a separate step. For a grouped chart with $k$ series in a group of total width 0.8, each bar has width $0.8/k$ and series $j$ is offset by $(j - (k-1)/2)\, w$ from the category. With $k = 3$, the width is $0.2667$ and the offsets are $-0.2667$, $0$ and $0.2667$. A stacked bar sits on the sum of the bars below it, which only makes sense for parts of a whole.

Reference lines, shaded spans and a legend come last. Offset annotations in points so they stay at a fixed distance from their target.

_Practice:_ [Figures, Axes & Line Plots](problem:data-science-matplotlib-figure-axes-lines) · [Scatter Plots: Colour, Size & Fits](problem:data-science-matplotlib-scatter-colour-size) · [Bar Charts: Simple, Grouped & Stacked](problem:data-science-matplotlib-bar-charts) · [Annotations, Reference Lines & Legends](problem:data-science-matplotlib-annotations-legends) · [Assemble: A Small Sales Dashboard](problem:data-science-matplotlib-assemble-dashboard)

## Higher-level libraries

**Seaborn** is matplotlib with the statistics built in. A `countplot` counts rows per category. A `barplot` shows the mean per category with bootstrapped 95% error bars, which can hide a tiny sample. `displot` and `catplot` create whole figures with one panel per value of a column, on shared axes.

**Plotly** stores a figure as data: `data` (traces) and `layout` (titles, axes). The browser draws it, which is why figures can be saved as JSON. `plotly.express` creates one trace per value of `color=`. A `px.bar` call draws one bar per row and does not sum, so aggregate first. Animation frames need fixed axis ranges so viewers can compare them.

The three libraries draw the same ideas, so the honest-chart rules apply to all of them.

_Practice:_ [Categorical Plots: barplot & countplot](problem:data-science-seaborn-categorical-plots) · [Relational Plots: scatterplot & lineplot](problem:data-science-seaborn-relational-plots) · [Figure-level Plots: displot, catplot & pairplot](problem:data-science-seaborn-facet-grids) · [Figures, Traces & Layout](problem:data-science-plotly-figure-traces-layout) · [Plotly Express: Scatter, Bar, Line & Histogram](problem:data-science-plotly-express-basics) · [Subplots & Facets](problem:data-science-plotly-subplots-facets) · [Animation Frames & Sliders](problem:data-science-plotly-animation-frames)

## Common mistakes

- **Choosing bins once and trusting the shape.** Fix: try two or three bin counts, or the Freedman-Diaconis rule.
- **Comparing bar heights across groups with unequal sizes.** Fix: use density, or the ECDF, which does not depend on sample size.
- **Letting the colour scale float.** Fix: pin `vmin`, `vmax` and `center` on every correlation heatmap.
- **Cutting the value axis of a bar chart.** Fix: start bars at zero.

## Check yourself

1. For $n = 10$, why does Sturges' rule give fewer bins than Freedman-Diaconis on the sample $x = [1, 2, 2, 3, 4, 5, 6, 7, 8, 30]$?
2. Why is the value 30 drawn as a dot on the box plot, and why does the upper whisker stop at 8?
3. What does an S-shape on a Q-Q plot tell you about the tails of the data?
4. Three series are grouped in one category with total width 0.8. What is the width of each bar, and where is the middle bar?
5. Why must two histograms you want to compare use the same bin edges?

<details class="answers">
<summary>Show answers</summary>

1. Sturges uses only $n$, giving $\lceil \log_2 10 \rceil + 1 = 5$ bins. Freedman-Diaconis uses the IQR, which is small compared with the range, so its bins are narrow and it needs 7 bins to cover the range of 29.
2. The fences are $-4.5$ and $13.5$, and 30 lies above the upper fence. The whisker stops at the largest value inside the fence, which is 8.
3. An S-shape with the ends curling away from the line means heavier tails than normal.
4. Each bar is $0.8/3 \approx 0.2667$ wide. The middle bar sits at the category's own position, with offset 0.
5. Bars of different widths or positions cannot be compared. Different edges can make two samples look different even when they are the same.

</details>
