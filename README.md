<div align="center">

<picture>
  <source srcset=".github/assets/hero-dark.svg" media="(prefers-color-scheme: dark)" />
  <img alt="TrenTorch: learn ML by building it" src=".github/assets/hero-light.svg" width="100%" />
</picture>

<p><b><!-- question-count -->2220<!-- /question-count --> machine learning coding problems that run in your browser, built on raw NumPy.</b></p>

[![CI](https://github.com/TrenTorch/TrenTorch/actions/workflows/ci.yml/badge.svg?branch=TrenTorch-Dev)](https://github.com/TrenTorch/TrenTorch/actions/workflows/ci.yml)
[![Contributors](https://img.shields.io/badge/contributors-29-orange.svg)](#team-engineers)
[![CodeFactor A+](https://img.shields.io/badge/CodeFactor-A%2B-2ecc71?logo=codefactor&logoColor=white)](https://www.codefactor.io/repository/github/trentorch/trentorch)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

[**Open trentorch.com**](https://trentorch.com) &nbsp;·&nbsp; [Quickstart](#quickstart) &nbsp;·&nbsp; [Curriculum](#curriculum) &nbsp;·&nbsp; [Contributing](#contributing) &nbsp;·&nbsp; [FAQ](#faq)

<table>
  <tr>
    <td align="center" width="170"><b><!-- question-count -->2220<!-- /question-count --></b><br /><sub>coding problems</sub></td>
    <td align="center" width="170"><b>12</b><br /><sub>topic areas</sub></td>
    <td align="center" width="170"><b>0</b><br /><sub><code>import torch</code> needed</sub></td>
  </tr>
</table>

<p>
  <img src=".github/assets/screenshot-questions.png" width="49%" alt="The TrenTorch ML curriculum page: subjects, chapters and problem counts, with a track menu on the left" />
  <img src=".github/assets/screenshot-ide.png" width="49%" alt="The TrenTorch in-browser editor: problem statement on the left, Python editor on the right, with Run and Submit buttons" />
</p>

</div>

---

## About

Most people learn ML frameworks by importing them. TrenTorch goes the other way: every operation traces back to raw NumPy, the architecture matches what production frameworks use, and there is no `import torch` anywhere in the curriculum. You know what `loss.backward()` does because you wrote it.

It is for people who already use PyTorch and want to know what happens underneath, and for people preparing for ML interviews who would rather solve real problems than reread notes. You need Python and some NumPy. You do not need a GPU.

TrenTorch runs at [trentorch.com](https://trentorch.com): <!-- question-count -->2220<!-- /question-count --> coding problems across 12 topic areas, with Python running in your browser through WebAssembly (Pyodide) and graded instantly. Your progress is saved to your account. The code is in [`TrenTorch_Web/`](TrenTorch_Web) (SvelteKit).

Every problem has a statement, a theory section, a starter file, tests, and a reference solution you can open once you want to compare. A **Problem of the Day** features one new web question every day.

---

## Quickstart

### In the browser

Open [trentorch.com](https://trentorch.com), sign in with GitHub, Google, or email, and start a question.

### Run it locally

<details>
<summary>Run the web app locally</summary>

```bash
# Requires Node.js 22 (what CI uses)
cd TrenTorch_Web
npm install
npm run dev
```

Sign-in uses Supabase. Copy `.env.example` to `.env` and fill in your own project keys to use it locally.

| Command | What it does |
|---|---|
| `npm run check` | Type check |
| `npm run lint` | Prettier and ESLint |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:pyodide` | Runs every question's reference solution and tests in a real Pyodide |
| `npm run build` | Production build (fully prerendered) |

</details>

---

## Curriculum

What each version covers. Open a section for the detail.

<details>
<summary>12 topic areas and their tracks</summary>

Every question has a problem statement, a theory section, a starter file, tests, and a reference solution.

| Area | Tracks |
|---|---|
| Math and statistics | Linear algebra, calculus, probability, information theory, data preprocessing, exploratory analysis, statistical inference |
| Classical ML | Linear regression, classification, decision trees, regularized models, ensembles, SVMs, instance-based and probabilistic models, unsupervised learning, evaluation, tabular foundation models |
| Deep learning core | Tensors, activations, losses, autograd |
| Training | Optimizers, layers, the training loop, regularization, why deep networks work |
| Sequence modeling | Tokenization, embeddings, recurrent networks, attention |
| Transformers and LLMs | The transformer block, modern architectures, language model assembly, LLM engineering |
| Inference | Attention mechanisms, KV cache and decoding, quantization, batching and serving metrics |
| Vision | Convolutions, pooling, CNN architecture and history, modern CNN concepts, vision transformers |
| Systems performance | Profiling, quantization, mixed-precision training, compression, acceleration, kernels |
| Distributed systems | Memoization, parallelism |
| RL and alignment | Reinforcement learning, post-training alignment, fine-tuning, benchmarking and a capstone |
| Production ML | Experiment tracking and versioning, deployment and serving, monitoring and drift |

</details>

---

## Repository

<details>
<summary>Repository structure</summary>

```text
TrenTorch/
├── TrenTorch_Web/                 # The app (SvelteKit, trentorch.com)
│   ├── platform/                      # Routes, components, assets
│   ├── processes/                     # Question runner, IDE content, POTD, auth, progress
│   ├── data/                          # Curriculum, question content (app_data/), POTD schedule
│   ├── pyodide-check/                 # Runs every question in Pyodide as a repo check
│   ├── e2e/                           # End-to-end and build-output checks
│   ├── supabase/migrations/           # Auth and user-data schema, with RLS policies
│   └── docs/                          # Design specs and plans
│
└── .github/                       # CI, bots and shared assets
```

</details>

---

## Contributing

Issues and pull requests are welcome. The full rules are in the [contributing guide](CONTRIBUTING.md). In short:

1. Pick an issue, or open one. Issues labelled [`good first issue`](https://github.com/TrenTorch/TrenTorch/labels/good%20first%20issue) are a good place to start.
2. Ask to be assigned before you begin.
3. Open a pull request. CI has to be green, and one review from someone other than the author is needed to merge.

The first-contribution bot greets you on your first PR, and once it merges you appear in the contributors grid below.

| Need | Where |
|---|---|
| Try the product | [trentorch.com](https://trentorch.com) |
| Ask a question or share an idea | [Discussions](https://github.com/TrenTorch/TrenTorch/discussions) |
| Report a bug | [Issues](https://github.com/TrenTorch/TrenTorch/issues) |
| Report a security problem | [SECURITY.md](SECURITY.md). Do not open a public issue. |
| Get in touch | [trentorch.com/contact](https://trentorch.com/contact) |

---

## Team Engineers

The maintainers, code owners first and then most active first (PRs plus issues). Counts are recomputed whenever a PR merges, from real issue and PR activity via [`.github/workflows/update-contributors.yml`](.github/workflows/update-contributors.yml).

<div align="center">

<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="50.0%">
        <a href="https://github.com/maanas1234"><img src=".github/assets/avatars/maanas1234-card.svg" width="209" height="197" alt="Maanas Tyagi"/></a>
        <br />
        <sub><strong>Principal Maintainer &amp; Core Engineer</strong></sub>
        <br />
        <sub>Catches bugs, builds solutions &amp; ships fast</sub>
        <br />
        <sub>Issues: 14 &middot; PRs: 100</sub>
        <br />
        &nbsp;
      </td>
      <td align="center" valign="top" width="50.0%">
        <a href="https://github.com/aadityansha06"><img src=".github/assets/avatars/aadityansha06-card.svg" width="209" height="197" alt="Aadityansha"/></a>
        <br />
        <sub><strong>Principal Maintainer &amp; Growth Lead</strong></sub>
        <br />
        <sub>Processor engineer, breathes Assembly &amp; CUDA</sub>
        <br />
        <sub>Issues: 1 &middot; PRs: 27</sub>
        <br />
        &nbsp;
      </td>
    </tr>
  </tbody>
</table>

</div>

---

## Open-Source Contributors

Everyone else who has had a PR merged, most active first (PRs plus issues), or is credited as a `Co-authored-by:` on one. Want to show up here? Get a PR merged, or get credited as a co-author on someone else's: the first-contribution bot will say hello on your first PR, and this grid updates automatically after it merges. A closed-without-merging PR doesn't count, and neither does an issue on its own.

<details>
<summary>Show all 27 contributors</summary>

<div align="center">

<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/Shashank-Tripathi-07"><img src=".github/assets/avatars/Shashank-Tripathi-07.svg" width="96" height="96" alt="Shashank-Tripathi-07"/></a>
        <br />
        <b>Shashank-Tripathi-07</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 18 &middot; PRs: 190</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/ShivtejG236"><img src=".github/assets/avatars/ShivtejG236.svg" width="96" height="96" alt="ShivtejG236"/></a>
        <br />
        <b>ShivtejG236</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 6 &middot; PRs: 130</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/JashT14"><img src=".github/assets/avatars/JashT14.svg" width="96" height="96" alt="JashT14"/></a>
        <br />
        <b>JashT14</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 10 &middot; PRs: 3</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/AllenGeorge08"><img src=".github/assets/avatars/AllenGeorge08.svg" width="96" height="96" alt="AllenGeorge08"/></a>
        <br />
        <b>AllenGeorge08</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 5 &middot; PRs: 5</sub>
      </td>
    </tr>
  </tbody>
  <tbody>
    <tr>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/TryingtobeingNikhil"><img src=".github/assets/avatars/TryingtobeingNikhil.svg" width="96" height="96" alt="TryingtobeingNikhil"/></a>
        <br />
        <b>TryingtobeingNikhil</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 5 &middot; PRs: 5</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/this-AR"><img src=".github/assets/avatars/this-AR.svg" width="96" height="96" alt="this-AR"/></a>
        <br />
        <b>this-AR</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 7 &middot; PRs: 2</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/shatrughantwt"><img src=".github/assets/avatars/shatrughantwt.svg" width="96" height="96" alt="shatrughantwt"/></a>
        <br />
        <b>shatrughantwt</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 2 &middot; PRs: 3</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/c2-07"><img src=".github/assets/avatars/c2-07.svg" width="96" height="96" alt="c2-07"/></a>
        <br />
        <b>c2-07</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 2 &middot; PRs: 2</sub>
      </td>
    </tr>
  </tbody>
  <tbody>
    <tr>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/VrajVed"><img src=".github/assets/avatars/VrajVed.svg" width="96" height="96" alt="VrajVed"/></a>
        <br />
        <b>VrajVed</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 1 &middot; PRs: 2</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/AYUSH-RAJ-1"><img src=".github/assets/avatars/AYUSH-RAJ-1.svg" width="96" height="96" alt="AYUSH-RAJ-1"/></a>
        <br />
        <b>AYUSH-RAJ-1</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 2 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/lokesh2004-g"><img src=".github/assets/avatars/lokesh2004-g.svg" width="96" height="96" alt="lokesh2004-g"/></a>
        <br />
        <b>lokesh2004-g</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 2 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/KeuqS"><img src=".github/assets/avatars/KeuqS.svg" width="96" height="96" alt="KeuqS"/></a>
        <br />
        <b>KeuqS</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 2</sub>
      </td>
    </tr>
  </tbody>
  <tbody>
    <tr>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/lux-liang"><img src=".github/assets/avatars/lux-liang.svg" width="96" height="96" alt="lux-liang"/></a>
        <br />
        <b>lux-liang</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 2</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/shivamraut747-ux"><img src=".github/assets/avatars/shivamraut747-ux.svg" width="96" height="96" alt="shivamraut747-ux"/></a>
        <br />
        <b>shivamraut747-ux</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 2</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/NaveenChandraAdhikari"><img src=".github/assets/avatars/NaveenChandraAdhikari.svg" width="96" height="96" alt="NaveenChandraAdhikari"/></a>
        <br />
        <b>NaveenChandraAdhikari</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 1 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/pendi1901"><img src=".github/assets/avatars/pendi1901.svg" width="96" height="96" alt="pendi1901"/></a>
        <br />
        <b>pendi1901</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 1 &middot; PRs: 1</sub>
      </td>
    </tr>
  </tbody>
  <tbody>
    <tr>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/ReetikaMishra23"><img src=".github/assets/avatars/ReetikaMishra23.svg" width="96" height="96" alt="ReetikaMishra23"/></a>
        <br />
        <b>ReetikaMishra23</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 1 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/Shreyacodess20"><img src=".github/assets/avatars/Shreyacodess20.svg" width="96" height="96" alt="Shreyacodess20"/></a>
        <br />
        <b>Shreyacodess20</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 1 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/spaxe-dev"><img src=".github/assets/avatars/spaxe-dev.svg" width="96" height="96" alt="spaxe-dev"/></a>
        <br />
        <b>spaxe-dev</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 1 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/abhay2geek"><img src=".github/assets/avatars/abhay2geek.svg" width="96" height="96" alt="abhay2geek"/></a>
        <br />
        <b>abhay2geek</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
    </tr>
  </tbody>
  <tbody>
    <tr>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/bernalalexis-try"><img src=".github/assets/avatars/bernalalexis-try.svg" width="96" height="96" alt="bernalalexis-try"/></a>
        <br />
        <b>bernalalexis-try</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/devsterxyz"><img src=".github/assets/avatars/devsterxyz.svg" width="96" height="96" alt="devsterxyz"/></a>
        <br />
        <b>devsterxyz</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/MahekPatel-2403"><img src=".github/assets/avatars/MahekPatel-2403.svg" width="96" height="96" alt="MahekPatel-2403"/></a>
        <br />
        <b>MahekPatel-2403</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/mayuriphad"><img src=".github/assets/avatars/mayuriphad.svg" width="96" height="96" alt="mayuriphad"/></a>
        <br />
        <b>mayuriphad</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
    </tr>
  </tbody>
  <tbody>
    <tr>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/MayurK-cmd"><img src=".github/assets/avatars/MayurK-cmd.svg" width="96" height="96" alt="MayurK-cmd"/></a>
        <br />
        <b>MayurK-cmd</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/pushkarkumarvats"><img src=".github/assets/avatars/pushkarkumarvats.svg" width="96" height="96" alt="pushkarkumarvats"/></a>
        <br />
        <b>pushkarkumarvats</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
      <td align="center" valign="top" width="25.0%">
        <a href="https://github.com/Saaarthak0102"><img src=".github/assets/avatars/Saaarthak0102.svg" width="96" height="96" alt="Saaarthak0102"/></a>
        <br />
        <b>Saaarthak0102</b>
        <br />
        <sub>Spots bugs, fixes them &amp; contributes</sub>
        <br />
        <sub>Issues: 0 &middot; PRs: 1</sub>
      </td>
    </tr>
  </tbody>
</table>

</div>

</details>

---

## Related projects

<details>
<summary>Related educational frameworks</summary>

- [tinygrad](https://github.com/tinygrad/tinygrad): George Hotz's minimalist framework
- [micrograd](https://github.com/karpathy/micrograd): Andrej Karpathy's tiny autograd
- [MiniTorch](https://minitorch.github.io/): Cornell's educational framework

</details>

## License

[Apache License 2.0](LICENSE). Third-party packages keep their own licences. See [NOTICE](NOTICE).

## Code of Conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). It applies in issues, pull requests, discussions, and on [trentorch.com](https://trentorch.com).

---

## FAQ

<details>
<summary>Is TrenTorch free?</summary>

Yes. The code is under the [Apache License 2.0](LICENSE), so you can use, change, and share it, including for work.

</details>

<details>
<summary>Do I need a GPU, PyTorch, or TensorFlow?</summary>

No. Everything runs on the CPU with NumPy, and the curriculum never imports PyTorch or TensorFlow. The web app runs Python 3.12 inside your browser, so there is nothing to install.

</details>

<details>
<summary>Where does my code run on the web app?</summary>

In your browser, using Pyodide (Python compiled to WebAssembly). Running and grading a question does not need a server. Your progress (which questions you have solved) is saved to your account, which you create by signing in with GitHub, Google, or an email link.

</details>

<details>
<summary>How do I add or fix a question?</summary>

Open an issue first and ask to be assigned, as described in the [contributing guide](CONTRIBUTING.md). Questions are plain files under `TrenTorch_Web/data/app_data/`, and the [authoring guide](TrenTorch_Web/data/app_data/README.md) explains the layout.

</details>

<details>
<summary>How do I get listed under Open-Source Contributors?</summary>

Get a pull request merged. A workflow updates the grid automatically after each merge. A closed-without-merging PR does not count, and neither does an issue on its own.

</details>

<details>
<summary>I found a bug. Where do I report it?</summary>

Open a [GitHub issue](https://github.com/TrenTorch/TrenTorch/issues) with steps to reproduce. For a security problem, do not open a public issue: follow [SECURITY.md](SECURITY.md).

</details>

---

---

<div align="center">

<a href="https://vercel.com/oss"><img src="https://vercel.com/oss/program-badge-2026.svg" height="24" alt="Vercel OSS Program" /></a>

<br />

<b>Build it yourself. Understand it fully.</b>

</div>
