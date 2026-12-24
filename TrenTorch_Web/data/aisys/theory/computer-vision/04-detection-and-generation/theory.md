# Detection and Generation

## Overlap and duplicate removal

Object detectors output boxes. Boxes are compared with **intersection over union** (IoU): the overlap area divided by the area covered by either box. Take $A = [0, 0, 10, 10]$ and $B = [5, 5, 15, 15]$. The overlap is $5 \times 5 = 25$. The union is $100 + 100 - 25 = 175$. So $\text{IoU} = 25/175 \approx 0.143$.

A detector often fires many boxes on one object. **Non-maximum suppression** (NMS) fixes this. Sort boxes by score. Keep the best one. Remove every remaining box whose IoU with it is above a threshold $\tau$. Repeat with what is left. Take boxes A (score 0.9), B = $[1, 1, 11, 11]$ (score 0.8) and C = $[50, 50, 60, 60]$ (score 0.7), with $\tau = 0.5$. B overlaps A with IoU $81/119 \approx 0.68$, so B is removed. C does not overlap A, so C is kept. The result is A and C.

_Practice:_ [Intersection over Union](problem:vision-box-iou)

_Practice:_ [Non-Maximum Suppression](problem:vision-non-maximum-suppression)

## Anchors and regression targets

An anchor-based detector places fixed reference boxes on every cell of a feature map. Each cell gets one anchor per scale and aspect ratio. Let the aspect ratio be $r = h / w$ and the scale be $s = \sqrt{wh}$. Then $w = s/\sqrt{r}$ and $h = s\sqrt{r}$, and every anchor has area $s^2$. Take scale 64 and $r = 4$. The anchor is $32 \times 128$ and its area is $4096$, the same as the square $64 \times 64$ anchor.

The network does not predict raw coordinates. It predicts offsets relative to the anchor. The **encoding** is:

$$d_x = \frac{g_x - a_x}{a_w}, \qquad d_w = \ln\frac{g_w}{a_w}$$

and the same for $y$ and $h$. Take anchor centre $(50, 50)$ with size $20 \times 40$, and ground truth centre $(60, 50)$ with size $40 \times 40$. Then $d_x = 0.5$, $d_y = 0$, $d_w = \ln 2 \approx 0.693$, $d_h = 0$. **Decoding** inverts this, $g_w = a_w e^{d_w}$.

Each anchor must then be labelled. An anchor whose best IoU is at least a positive threshold is positive. One below a negative threshold is background. Those in between are ignored. Each ground-truth box also claims its best anchor, so small objects are not missed.

_Practice:_ [Anchor Box Generation](problem:vision-anchor-generation)

_Practice:_ [Box Encoding & Decoding](problem:vision-box-encode-decode)

_Practice:_ [Anchor Matching](problem:vision-anchor-matching)

## Scoring a detector

Accuracy does not work for detectors. A detector returns a ranked list, and the score depends on where you cut the list. **Average precision** (AP) looks at the whole list. Sort detections by score. Label each one as a true or false positive. After each step compute precision, which is true positives over detections so far, and recall, which is true positives over all ground-truth boxes.

Take 3 ground-truth objects and detections in the order TP, FP, TP, TP. Precision is $1, 0.5, 0.667, 0.75$. Recall is $0.333, 0.333, 0.667, 1$. Replace each precision by the best precision at any higher recall. Then AP is the sum of recall steps times these values: $\frac13 \times 1 + \frac13 \times 0.75 + \frac13 \times 0.75 = 0.833$.

_Practice:_ [Average Precision](problem:vision-average-precision)

## Adding and removing noise

Diffusion models learn to reverse a noising process. The forward process adds Gaussian noise over $T$ steps. Its variance schedule is $\beta_t$. The cumulative product $\bar\alpha_t = \prod_{s \le t}(1 - \beta_s)$ says how much signal is left. A linear schedule from $10^{-4}$ to $0.02$ over 1000 steps gives $\bar\alpha_{500} \approx 0.079$ and $\bar\alpha_{1000} \approx 4 \times 10^{-5}$. The cosine schedule removes signal more gently at both ends.

The forward process has a closed form that jumps straight to step $t$:

$$x_t = \sqrt{\bar\alpha_t}\, x_0 + \sqrt{1 - \bar\alpha_t}\, \epsilon, \qquad \epsilon \sim \mathcal{N}(0, I)$$

If $\bar\alpha_t = 0.25$, then $x_t = 0.5\, x_0 + 0.866\, \epsilon$. The signal-to-noise ratio is $0.25/0.75 = 1/3$.

Training picks a random $t$, builds $x_t$, and asks a network $\epsilon_\theta(x_t, t)$ to predict the noise. The loss is $\lVert \epsilon - \epsilon_\theta(x_t, t) \rVert^2$. Predicting the noise also gives an estimate of the clean image: $\hat{x}_0 = (x_t - \sqrt{1 - \bar\alpha_t}\,\hat\epsilon)/\sqrt{\bar\alpha_t}$.

_Practice:_ [Noise Schedules](problem:vision-noise-schedules)

_Practice:_ [Forward Diffusion](problem:vision-forward-diffusion)

_Practice:_ [Noise Prediction Loss](problem:vision-noise-prediction-loss)

## Sampling from noise

Generation starts from pure noise $x_T$ and steps back to $x_0$. A **DDPM** step subtracts the predicted noise and then adds fresh noise of size $\sqrt{\beta_t}$. The fresh noise makes the output random. It takes about 1000 network calls.

**DDIM** removes the fresh noise. It predicts $\hat{x}_0$, then re-noises that estimate to a later target level $\bar\alpha_{t'}$ with the same predicted noise. This is deterministic. The same starting noise always gives the same image. Because it can skip steps, a few dozen steps can replace 1000. With $\eta = 0$ the step is deterministic. With $\eta = 1$ it becomes DDPM-like.

_Practice:_ [DDPM Reverse Sampling](problem:vision-ddpm-sampling-step)

_Practice:_ [DDIM Sampling](problem:vision-ddim-sampling-step)

## Guiding the sample

A conditional diffusion model may follow the prompt only loosely. **Classifier-free guidance** runs the network twice per step: once with the prompt and once with a null prompt. It then extrapolates past the conditional prediction:

$$\tilde\epsilon = \epsilon_{\text{uncond}} + w\,(\epsilon_{\text{cond}} - \epsilon_{\text{uncond}})$$

With $\epsilon_{\text{uncond}} = 0.2$, $\epsilon_{\text{cond}} = 0.5$ and $w = 7.5$, the guided value is $0.2 + 7.5 \times 0.3 = 2.45$. With $w = 1$ the result is the plain conditional prediction. Larger $w$ follows the prompt more closely, but it reduces diversity and can oversaturate images.

_Practice:_ [Classifier-Free Guidance](problem:vision-classifier-free-guidance)

## Common mistakes

- **Using the wrong IoU for NMS.** Clamp the overlap width and height at zero, or disjoint boxes get negative areas.
- **Confusing anchor ratio with aspect ratio direction.** Here $r = h/w$. Swapping it turns tall anchors into wide ones.
- **Encoding against the image size.** $d_w = \ln(g_w/a_w)$ divides by the anchor's width, not the image's width.
- **Calculating AP from raw precision.** Use the interpolated precision, the best value at any higher recall.
- **Expecting DDIM to match DDPM.** Its output is deterministic. DDPM output is random.

## Check yourself

1. A lower-scoring box has IoU 0.6 with a kept box, and NMS uses $\tau = 0.5$. Is it kept?
2. Anchor scale 32 with aspect ratio $r = 4$. What are its width and height?
3. For $\bar\alpha_t = 0.5$, what is the signal-to-noise ratio?
4. With $\epsilon_{\text{uncond}} = 0.1$, $\epsilon_{\text{cond}} = 0.3$ and $w = 1$, what is the guided value?
5. Why does DDIM need fewer steps than DDPM?

<details class="answers">
<summary>Show answers</summary>

1. No. Its IoU $0.6$ is above $\tau = 0.5$, so it is removed.
2. $w = 32/\sqrt{4} = 16$ and $h = 32 \times 2 = 64$, so $16 \times 64$ with area 1024.
3. $0.5/0.5 = 1$.
4. $0.1 + 1 \times (0.3 - 0.1) = 0.3$, which equals the conditional prediction.
5. DDIM does not inject fresh noise, and it can jump between noise levels that are far apart. It takes large steps along the predicted direction.

</details>
