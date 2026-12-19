# Contributing to TrenTorch

Thanks for helping. This page covers the licence terms for what you contribute.
The step-by-step guide (how to pick an issue, branch, test, and open a pull
request) is in [TrenTorch_CLI/docs/CONTRIBUTING.md](TrenTorch_CLI/docs/CONTRIBUTING.md).
Please read it before you start. The short version: open or find an issue,
describe your approach, and wait for a maintainer to assign it to you before you
open a PR.

## Licence of your contribution

TrenTorch is licensed under the [Apache License 2.0](LICENSE). When you
contribute, you agree that your contribution is licensed under the same terms
(Apache-2.0). This is called "inbound = outbound": what comes in has the same
licence as what goes out. You keep your own copyright. Nothing is signed away,
and you do not need to fill in a separate agreement.

This covers anything you submit, including code, tests, question content,
documentation, and comments.

One exception. Some text in the CLI modules comes from TinyTorch and is licensed
under CC BY-NC-SA 4.0. If you edit that text, your edit stays under that
licence. See [NOTICE](NOTICE) for which files this covers.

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
