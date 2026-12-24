# Tabular Foundation Models

Most models for tables learn one set of weights for one dataset. A tabular foundation model works differently. One network is trained once on many synthetic tables. Then it reads a new table and predicts from it directly, with no training on that table. This chapter builds the parts it uses: attention over rows and over columns, residual connections, and in-context prediction.

## Attention as a weighted average

**Attention** builds each output as a weighted average of value vectors. The weights come from how well a query matches each key. For one query $q$, a set of keys $K$, and values $V$:

$$\text{scores} = \frac{q K^\top}{\sqrt{d_k}} \qquad \text{weights} = \text{softmax}(\text{scores}) \qquad \text{output} = \text{weights} \cdot V$$

The division by $\sqrt{d_k}$ keeps the dot products from growing with the key size. Large scores would push the softmax to a near one-hot shape, where gradients are close to zero.

Take one query $q = [1, 0]$, two keys $[1, 0]$ and $[0, 1]$, and values $[10, 0]$ and $[0, 10]$. The key size is 2. The scores are $[1/\sqrt 2, 0] = [0.7071, 0]$. The softmax gives weights $[0.6698, 0.3302]$. The output is $0.6698 \cdot [10, 0] + 0.3302 \cdot [0, 10] = [6.6976, 3.3024]$. The output leans toward the value whose key matches the query, but it is not equal to either value.

The code below runs the same steps with NumPy:

```python
import numpy as np

def softmax(x, axis=-1):
    e = np.exp(x - x.max(axis=axis, keepdims=True))
    return e / e.sum(axis=axis, keepdims=True)

def scaled_dot_product_attention(q, k, v):
    scores = q @ k.T / np.sqrt(k.shape[-1])
    w = softmax(scores, axis=-1)
    return w @ v

q = np.array([[1.0, 0.0]])
k = np.array([[1.0, 0.0], [0.0, 1.0]])
v = np.array([[10.0, 0.0], [0.0, 10.0]])
print(scaled_dot_product_attention(q, k, v).round(4))   # [[6.6976 3.3024]]
```

## Row-wise attention: interactions inside one sample

A table of shape (rows, columns, $d_{\text{model}}$) holds one embedding per cell. **Row-wise attention** runs attention inside each row. The columns of one sample are the sequence. Cell $(i, c)$ can attend to every other cell of row $i$, but never to a cell in another row.

This lets the model learn interactions between features of one sample. A cell can take its value from the cells of its own row that matter for it. Because rows never mix, row-wise attention also keeps the model fair across samples. The result for one row does not change when another row is added or removed.

_Practice:_ [Row-Wise Attention](problem:tabular-foundation-models-row-wise-attention)

## Column-wise attention: comparing samples

**Column-wise attention** is the same mechanism along the other axis. Now the rows of one column are the sequence. Cell $(i, c)$ can attend to every row's value in column $c$.

This tells the model how a sample compares with the rest of the table. A value of 90 may be ordinary in one column and unusual in another. Row-wise attention cannot see this, because it never looks at other rows. Column-wise attention can.

The two directions answer different questions. Row-wise attention asks which of this sample's features go together. Column-wise attention asks how this sample's value sits among all samples for that feature.

_Practice:_ [Column-Wise Attention](problem:tabular-foundation-models-column-wise-attention)

## The two-way block and residual connections

A **two-way attention block** runs row-wise attention, then column-wise attention on its output. Each step adds its input back to its output. This is a **residual connection**:

$$\text{output} = \text{input} + \text{attention}(\text{input})$$

The residual makes the attention layer learn only what to add to the representation, instead of rebuilding it from nothing. It also gives a simple test for an implementation. If all attention weights are zero, the attention term is zero, and the block returns its input unchanged. Stacking many blocks trains more easily for the same reason.

After several blocks, information from any cell can reach any other cell. A block only mixes within rows or within columns, but alternating the two spreads information across the whole table.

_Practice:_ [Two-Way Attention Block](problem:tabular-foundation-models-two-way-attention-block)

## In-context prediction: learning from the table itself

Usual models adjust their weights to each dataset. In-context learning does not. The network is trained once, offline, on many synthetic tables. Its weights are then frozen. For a new dataset, the labeled training rows and the unlabeled query rows are placed in one table. The query rows have their target set to 0, a mask marking them as unknown. One forward pass gives predictions for the query rows.

The model is permutation-equivariant. If you shuffle the rows of the input, the output rows shuffle in the same way and nothing else changes. Attention has no order by itself, so the model needs no positional encoding. Positional encoding is needed in sequence models, where word order carries meaning. Rows in a table have no order, so adding one would be wrong.

_Practice:_ [In-Context Prediction](problem:tabular-foundation-models-in-context-prediction)

The original idea appeared in TabPFN (Hollmann et al., 2022). The row and column attention pattern is also used in SAINT (Somepalli et al., 2021).

## Common mistakes

- **Letting attention mix rows in row-wise mode.** Build the mask or reshape so each row is its own sequence. Check that changing one row leaves other rows' outputs unchanged.
- **Forgetting the $\sqrt{d_k}$ scale.** Without it the softmax saturates for large key sizes. Divide the scores by $\sqrt{d_k}$.
- **Adding positional encoding to table rows.** Row order is arbitrary, so the output would depend on an accident of storage. Test permutation equivariance by shuffling rows.
- **Dropping the residual connection.** Deep stacks become hard to train. Add the input back to each attention output.
- **Leaking the query labels.** If the query rows carry their true targets, the model copies them and the score is meaningless. Set query targets to 0 and use the mask.
- **Training again for each new dataset.** That defeats in-context prediction. The frozen weights should be used as they are.

## Check yourself

1. For $q = [1, 0]$, keys $[1, 0]$ and $[0, 1]$, and key size 2, what are the two softmax weights, to four decimals?
2. In a table of 5 rows and 3 columns, which cells can cell $(2, 1)$ attend to under row-wise attention?
3. Why does column-wise attention reveal that a value is unusual for its feature, when row-wise attention does not?
4. If a two-way block has all attention weights set to zero, what is its output?
5. Why should a tabular model not use positional encoding over rows?

<details class="answers">
<summary>Show answers</summary>

1. The scores are $[0.7071, 0]$. The weights are $[0.6698, 0.3302]$.
2. Only the cells of row 2 in columns 0, 1 and 2. That is the three cells of that row, including itself.
3. Column-wise attention compares a cell with the same feature's values across all rows. Row-wise attention never sees other rows.
4. The attention term is zero, so the residual passes the input through unchanged.
5. Row order is arbitrary. Positional encoding would make the prediction depend on that order. The model should give the same answers however the rows are arranged.

</details>
