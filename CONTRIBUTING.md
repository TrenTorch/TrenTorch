# Contributing to TrenTorch

Thanks for your interest in contributing. By taking part, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

TrenTorch is an educational ML project, so every change should make things clearer for someone learning, not just more correct in the abstract:

- **Help people learn**: make concepts clearer.
- **Keep the progression**: a question should not rely on something its track has not taught yet.
- **Keep it simple**: clarity over production complexity.

## How to contribute

Every change starts with an issue and ends with a merged PR. The order matters: it stops two people fixing the same bug and lets a maintainer catch a wrong approach before you spend time on it.

1. **Raise an issue.** Check the open issues first. Then use the bug report form and cover three things:
   - **What is wrong.** What happened, and what you expected instead.
   - **Everything needed to recreate it.** The steps on the site with the question URL, the full error output, your OS and browser.
   - **How big it is.** Pick a severity from the table below.

   Make the last line of the issue a clear choice: **"I want to work on this"** or **"I want someone else to solve this"**.

2. **If you want to solve it, describe your approach** in the issue and ask the maintainers whether it is right. Do not start the PR yet.

3. **Wait for approval and assignment.** A maintainer replies and assigns the issue to you. Only the assigned person works on an issue.

4. **Open the PR.** Branch from `TrenTorch-Web-Dev`, make the change, and open a PR that references the issue (for example `Fixes #123`). The maintainers review it, ask for changes or make them, and merge it.

5. **Keep it moving.** If you are assigned an issue and there is no PR within **3 days**, a bot pings the maintainer so it can be reassigned. A draft PR counts as work in progress. If you can no longer work on it, say so in the issue. There is no penalty for handing an issue back.

6. **Do not take an issue assigned to someone else.** If an issue looks abandoned, comment and ask. After 3 days without a PR the maintainer is pinged and will reassign it.

Security problems do **not** go through a public issue. Follow [SECURITY.md](SECURITY.md).

### Severity

| Severity | What it means |
|---|---|
| Critical | The site is unusable, data is lost or wrong, or a question's tests are wrong for every student |
| Major | A core feature or a whole question fails, with no reasonable workaround |
| Minor | Something is wrong or confusing, but there is a workaround |
| Cosmetic | Typos, wording, layout, or docs that do not change behaviour |

## Branches

Clone and branch from the right one. A plain `git clone` gives you `TrenTorch-Dev`, which does **not** carry the full website, so the website changes you expect to see are missing there.

| Branch | What it is for | Open PRs against it? |
|---|---|---|
| `TrenTorch-Web-Dev` | **All website work**: the app, questions, theory, the curriculum. Merges here are published to the Vercel site. | **Yes. This is the default for any website change.** |
| `TrenTorch-Dev` | The command-line tool, repository docs and CI that do not touch the website. | Only for those changes. |
| `TrenTorch-Main`, `TrenTorch-Web-Main` | Maintainer use only. | No. |

Opened a website PR against `TrenTorch-Dev` by mistake? A bot moves it to `TrenTorch-Web-Dev` when it changes files in `TrenTorch_Web/`, and leaves a comment saying so.

The live site at trentorch.com is built from a separate repository. After a change is merged into `TrenTorch-Web-Dev`, a maintainer carries it across by hand, because that repository's layout and question set are not identical to this one.

## Getting started

```bash
git clone -b TrenTorch-Web-Dev https://github.com/TrenTorch/TrenTorch.git
cd TrenTorch/TrenTorch_Web
npm install
npm run dev
```

Sign-in uses Supabase. Copy `.env.example` to `.env` and add your own project keys to use it locally. Question content lives under `TrenTorch_Web/data/app_data/`; the [authoring guide](TrenTorch_Web/data/app_data/README.md) explains the layout.

## Workflow

```bash
git checkout TrenTorch-Web-Dev
git pull origin TrenTorch-Web-Dev
git checkout -b your-github-username/your-improvement
git add <specific-files>    # not `git add .`
git commit -s -m "fix: describe the change"
git push origin your-github-username/your-improvement
# then open a PR on GitHub against TrenTorch-Web-Dev
```

- **Branch names**: `<github-username>/<feature-name>`, lowercase, hyphens.
- **PR titles** follow [Conventional Commits](https://www.conventionalcommits.org/) (`fix:`, `feat:`, `docs:`, `ci:`). A check enforces it.
- **No AI co-author trailers.** A check rejects commits that credit an AI tool as a co-author or carry a "Generated with" footer.
- **Do not commit straight to** `TrenTorch-Dev`, `TrenTorch-Web-Dev` or `TrenTorch-Main`. Use your own branch.
- **One thing per PR.** A bug fix and an unrelated refactor together are harder to review and to revert.
- Every PR needs one approving review from someone other than its author, and CI has to be green.

## Testing

Run these from `TrenTorch_Web/`:

```bash
npm run check          # types
npm run lint           # prettier and eslint
npm run test           # unit tests
npm run test:pyodide   # runs every question's solution and tests in a real Pyodide
```

## Licence of your contribution

TrenTorch is licensed under the [Apache License 2.0](LICENSE). When you
contribute, you agree that your contribution is licensed under the same terms
(Apache-2.0). This is called "inbound = outbound": what comes in has the same
licence as what goes out. You keep your own copyright. Nothing is signed away,
and you do not need to fill in a separate agreement.

This covers anything you submit, including code, tests, question content,
documentation, and comments.

## Sign off your commits (DCO)

We use the [Developer Certificate of Origin](https://developercertificate.org/),
version 1.1. It is a short statement that says you wrote the contribution, or
that you have the right to submit it under this project's licence. You agree to
it by adding a `Signed-off-by` line to each commit:

```bash
git commit -s -m "fix: describe the change"
```

This adds a line with your name and email from your git settings:

```
Signed-off-by: Your Name <you@example.com>
```

Use your real name. If you forgot the sign-off on a commit, you can add it to the
last commit with `git commit --amend -s`.

## Only submit work you have the right to share

- Write it yourself, or make sure its licence allows it to be included under
  Apache-2.0 (permissive licences such as MIT, BSD, and Apache-2.0 usually do).
- Do not copy from sources that forbid it, such as non-commercial or
  copyleft-licensed code and text, or from books, courses, or other people's
  solutions without permission.
- If you use an AI tool, you are still responsible for what you submit. Check
  that it is correct, and that it does not reproduce someone else's text or code.
- If your change includes anything you did not write, say where it came from and
  under which licence, in the PR description.



## Questions

Ask in the issue you are working on, or in
[Discussions](https://github.com/TrenTorch/TrenTorch/discussions). Report
security problems privately, as described in [SECURITY.md](SECURITY.md).
