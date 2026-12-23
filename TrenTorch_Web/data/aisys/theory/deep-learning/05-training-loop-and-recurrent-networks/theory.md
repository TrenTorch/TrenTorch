# Training Loop and Recurrent Networks

This chapter puts the earlier parts together. It shows how batches flow through a training loop, why depth can help and also hurt, and how recurrent networks handle sequences such as text. Recurrent networks are the reason the gradient problems from earlier matter so much.

## The training loop, batches and modes

A **DataLoader** turns a dataset into batches. With 10 samples and a batch size of 4, it yields batches of 4, 4 and 2. With `drop_last` set, the short batch is dropped, leaving 2 batches. Each epoch the loader shuffles the order so the model does not see the same sequence every time.

One training step has five parts: run the batch forward, compute the loss, backpropagate, let the optimizer update the weights, and clear the old gradients. A tiny example with one input $x = 1$, target $y = 2$, and a squared-error loss shows the pattern. With learning rate 0.1 and $w$ starting at 0:

- Step 1: prediction 0, gradient $2(0 - 2) = -4$, so $w = 0.4$.
- Step 2: prediction 0.4, gradient $-3.2$, so $w = 0.72$.
- Step 3: prediction 0.72, gradient $-2.56$, so $w = 0.976$.

The loss falls from 4.0 to 2.56 to 1.64. The prediction moves toward 2 on every step.

Layers such as dropout and batch normalization behave differently in training and in testing. `model.train()` turns on random dropout and uses batch statistics. `model.eval()` turns off dropout and uses fixed statistics stored during training. Forgetting this call is a common source of wrong test scores.

Loss values are noisy from batch to batch. A **moving average** over the last few values shows the trend. For losses $[1.0, 0.8, 0.9, 0.6, 0.7]$ with a window of 3, the averages are $0.9$, $0.7667$ and $0.7333$.

_Practice:_ [Dataset & DataLoader](problem:dl-training-dataset-dataloader), [Assemble Training Loop](problem:dl-training-assemble-training-loop), [Train & Eval Mode](problem:dl-training-train-eval-mode) and [Metric Tracking](problem:dl-training-metric-tracking)

## Why depth helps

A network with one hidden layer of sigmoid units can approximate any reasonable function, given enough units. This is the universal approximation theorem. Each sigmoid unit acts as a soft step. Two steps with opposite sign make a bump. Take $\sigma(10(x+1)) - \sigma(10(x-1))$. At $x = 0$ it is 0.9999, at $x = 1$ it is 0.5, and at $x = 3$ it is 0.0. Placing many bumps gives a close fit to any curve.

The theorem does not say the wide single layer is efficient. Deep networks reuse features. A first layer finds edges, a second finds shapes built from edges, and later layers find objects built from shapes. The number of possible inputs grows exponentially with size, so a lookup table cannot work. A 28 by 28 binary image has $2^{784}$ possible values. Reusable features let a network generalize to inputs it has never seen.

_Practice:_ [Universal Approximation](problem:dl-training-universal-approximation), [Representation Learning](problem:dl-training-representation-learning) and [Overparameterization & Double Descent](problem:dl-training-overparameterization-double-descent)

## Vanishing gradients and BatchNorm

Backpropagation multiplies the gradient by each layer's weights on the way back. If each layer scales the gradient by 0.9, after 50 layers the scale is $0.9^{50} = 0.00515$. Early layers then learn very slowly. If each layer scales by 1.1, the scale is $1.1^{50} = 117.4$, and the gradient explodes. Good initialization keeps the scale near 1 at the start, but it does not hold through training.

**Batch normalization** normalizes each feature over the batch. For a batch with values $[1, 2, 3, 4]$, the mean is 2.5 and the variance is 1.25. The normalized values are $[-1.3416, -0.4472, 0.4472, 1.3416]$. Then $\gamma$ and $\beta$ scale and shift them. During testing, BatchNorm uses running averages collected in training. The original paper said this fixes "internal covariate shift". Later work suggests other effects, such as a smoother loss landscape, may explain much of the benefit.

_Practice:_ [Vanishing & Exploding Gradients](problem:dl-training-vanishing-exploding-gradients) and [BatchNorm](problem:dl-training-batchnorm)

## The RNN cell and backpropagation through time

A **recurrent neural network** reads a sequence one step at a time. It keeps a hidden state $h$ that carries information forward:

$$h_t = \tanh(W_{ih} x_t + b_{ih} + W_{hh} h_{t-1} + b_{hh})$$

For a scalar example with $x = 1$, $h_{t-1} = 0.5$, $W_{ih} = 0.8$, $W_{hh} = 0.6$, and zero biases, $h_t = \tanh(0.8 + 0.3) = \tanh(1.1) = 0.8005$.

The same weight $W_{hh}$ is used at every step. Training unrolls the network over the sequence and backpropagates through all the steps. This is **backpropagation through time (BPTT)**. Over $N$ steps the gradient is multiplied by $W_{hh}$ about $N$ times. If $W_{hh}$ has a largest eigenvalue below 1, the gradient vanishes for long sequences. If it is above 1, the gradient explodes. Gradient clipping is the usual remedy for explosion, and LSTM and GRU cells are the remedy for vanishing.

_Practice:_ [Vanilla RNN Forward](problem:seq-rnn-cell-forward), [Vanilla RNN Backward](problem:seq-rnn-cell-backward) and [Backpropagation Through Time](problem:seq-rnn-bptt-vanishing-exploding)

## LSTM and GRU: gates that control memory

An **LSTM** adds a cell state $c$ that changes mainly by addition. Three sigmoid gates control it. The input gate $i$ decides how much new content to write, the forget gate $f$ decides how much old content to keep, and the output gate $o$ decides how much to show. The update is:

$$c_t = f \odot c_{t-1} + i \odot g \qquad h_t = o \odot \tanh(c_t)$$

Here $g = \tanh(\cdot)$ is the candidate content. Take scalar values with $c_{t-1} = 0.5$ and gate inputs that give $i = 0.5498$, $f = 0.7311$, $g = 0.4621$ and $o = 0.5744$. Then $c_t = 0.7311 \cdot 0.5 + 0.5498 \cdot 0.4621 = 0.6196$, and $h_t = 0.5744 \cdot \tanh(0.6196) = 0.3164$. Because the cell state is updated by adding a gated term, gradients can flow across many steps without being multiplied by $W_{hh}$ each time.

A **GRU** merges these ideas into two gates and has no separate cell state. The update gate $z$ blends the old state and a new candidate:

$$h_t = (1 - z) \odot n + z \odot h_{t-1}$$

With the same kind of scalar inputs and $h_{t-1} = 0.5$, the GRU gives $z = 0.6457$, $n = 0.8584$ and $h_t = 0.627$. GRUs have fewer parameters than LSTMs and often train about as well.

_Practice:_ [LSTM Forward](problem:seq-rnn-lstm-cell-forward) and [GRU Forward](problem:seq-rnn-gru-cell-forward)

## Bidirectional RNNs and the seq2seq bottleneck

A plain RNN reads only left to right, so the state at position 5 knows nothing about position 6. A **bidirectional RNN** runs a second RNN from right to left and joins the two states at each position with `concat`. This suits tagging and classification, where the whole sentence is available. It does not suit text generation, where future tokens do not exist yet.

The classic **sequence-to-sequence** model has an encoder RNN and a decoder RNN. The encoder reads the input and keeps only its final hidden state, the context vector. The decoder starts from that vector. This is a **bottleneck**: one fixed-size vector must hold the whole input. Long sentences lose information. Attention, which lets the decoder look back at all encoder states, was introduced to fix this.

_Practice:_ [Bidirectional RNN](problem:seq-rnn-bidirectional) and [Seq2Seq Bottleneck](problem:seq-rnn-seq2seq-bottleneck)

## Common mistakes

- **Forgetting `model.eval()` before testing.** Dropout stays random and BatchNorm uses the wrong statistics. Call `eval()` before evaluation, and `train()` before the next training epoch.
- **Dropping the last short batch silently.** A batch of 2 still needs to be processed. Set `drop_last` only on purpose.
- **Clearing gradients too late.** Gradients add up across calls. Clear them before each backward pass.
- **Assuming BPTT is cheap.** Memory grows with the sequence length, and gradients can vanish or explode. Clip gradients and consider truncating the sequence.
- **Expecting a GRU or LSTM to remove all gradient problems.** They reduce vanishing, but very long sequences can still be hard. Clip gradients for exploding ones.
- **Using a bidirectional RNN to generate text.** The reverse pass would read tokens the model has not generated yet.

## Check yourself

1. With 11 samples and a batch size of 4, how many batches does a DataLoader produce with `drop_last=False`, and how many with `drop_last=True`?
2. Why does a DataLoader shuffle the samples each epoch?
3. A layer multiplies the gradient by 0.95 per step. What is the scale after 40 steps, to four decimal places?
4. In an LSTM, why does the forget gate being near 1 help gradients flow?
5. Why can a bidirectional RNN not be used for next-word generation?

<details class="answers">
<summary>Show answers</summary>

1. With `drop_last=False` there are 3 batches (4, 4, 3). With `drop_last=True` there are 2.
2. The model should see the samples in a different order each epoch, so it does not learn the order itself. Shuffling reduces the chance that consecutive batches are similar.
3. $0.95^{40} = 0.1285$.
4. When $f \approx 1$, $c_t \approx c_{t-1} + i \odot g$. The old cell state passes through without being multiplied by a weight matrix each step, so the gradient is not repeatedly scaled down.
5. The reverse pass reads future tokens, and those do not exist at generation time.

</details>
