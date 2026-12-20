#!/usr/bin/env python3
"""Turn this repo's README.md into the README for the TrenTorch org page.

The org page shows profile/README.md from the separate TrenTorch/.github
repo. Links and images in our README.md are written relative to this repo
(`.github/assets/hero-light.svg`, `LICENSE`, `TrenTorch_Web/docs/...`), so
they would not resolve there. This script points them at TrenTorch-Dev on
GitHub instead.

What changes: relative markdown links and relative `src`, `srcset` and `href`
values in HTML. Images go to raw.githubusercontent.com, everything else goes
to github.com/.../blob/. What does not change: in-page anchors, absolute URLs,
mailto: and similar schemes, root-relative paths, and text inside fenced code
blocks.

Usage (run by .github/workflows/sync-org-profile.yml):
    python3 .github/scripts/sync_org_profile.py README.md org-profile/profile/README.md
    python3 .github/scripts/sync_org_profile.py --selftest
"""

import re
import sys
from pathlib import Path

REPO = "TrenTorch/TrenTorch"
BRANCH = "TrenTorch-Dev"
RAW_PREFIX = f"https://raw.githubusercontent.com/{REPO}/{BRANCH}/"
BLOB_PREFIX = f"https://github.com/{REPO}/blob/{BRANCH}/"
IMAGE_SUFFIXES = (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp")
FENCE_MARKERS = ("```", "~~~")

# [text](target) and [text](target "title"): captures the target and the title
MARKDOWN_TARGET = re.compile(r'\]\((?P<url>[^)\s]+)(?P<title>\s+"[^"]*")?\)')
# src="..", srcset="..", href=".." with either kind of quote
HTML_ATTRIBUTE = re.compile(
    r"""\b(?P<name>src|srcset|href)=(?P<quote>["'])(?P<url>[^"']*)(?P=quote)"""
)
# something like https: or mailto: at the start
URL_SCHEME = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")


def needs_rewrite(url: str) -> bool:
    """True for a repo-relative path such as `docs/a.md` or `./LICENSE`."""
    if not url:
        return False
    if url[0] in "#/":
        return False
    return URL_SCHEME.match(url) is None


def looks_like_image(path: str) -> bool:
    bare = path.split("#", 1)[0].split("?", 1)[0]
    return bare.lower().endswith(IMAGE_SUFFIXES)


def to_absolute(url: str, *, force_image: bool = False) -> str:
    if not needs_rewrite(url):
        return url
    path = url[2:] if url.startswith("./") else url
    if force_image or looks_like_image(path):
        return RAW_PREFIX + path
    return BLOB_PREFIX + path


def fix_markdown(match: re.Match) -> str:
    title = match["title"] or ""
    return f"]({to_absolute(match['url'])}{title})"


def fix_html(match: re.Match) -> str:
    # href links to a page unless the file type says it is a picture; the
    # other two attributes always load a picture.
    is_image_attribute = match["name"] != "href"
    url = to_absolute(match["url"], force_image=is_image_attribute)
    return f"{match['name']}={match['quote']}{url}{match['quote']}"


def fix_line(line: str) -> str:
    return HTML_ATTRIBUTE.sub(fix_html, MARKDOWN_TARGET.sub(fix_markdown, line))


def convert(markdown: str) -> str:
    """Rewrite every line that is not inside a fenced code block."""
    open_fence = None
    result = []
    for line in markdown.split("\n"):
        head = line.lstrip()[:3]
        marker = head if head in FENCE_MARKERS else None
        if open_fence is None:
            if marker:
                open_fence = marker
                result.append(line)
            else:
                result.append(fix_line(line))
        else:
            if marker == open_fence:
                open_fence = None
            result.append(line)
    return "\n".join(result)


SELFTEST_CASES = [
    # markdown links and images
    ("[Contributing](CONTRIBUTING.md)", f"[Contributing]({BLOB_PREFIX}CONTRIBUTING.md)"),
    ("[Doc](TrenTorch_Web/docs/a.md#top)", f"[Doc]({BLOB_PREFIX}TrenTorch_Web/docs/a.md#top)"),
    ("[License](LICENSE)", f"[License]({BLOB_PREFIX}LICENSE)"),
    ("![x](.github/assets/a.png)", f"![x]({RAW_PREFIX}.github/assets/a.png)"),
    ('[a](docs/x.md "Title")', f'[a]({BLOB_PREFIX}docs/x.md "Title")'),
    ("[a](./docs/x.md)", f"[a]({BLOB_PREFIX}docs/x.md)"),
    # a badge is an image wrapped in a link; only the relative part changes
    (
        "[![License](https://img.shields.io/b.svg)](LICENSE)",
        f"[![License](https://img.shields.io/b.svg)]({BLOB_PREFIX}LICENSE)",
    ),
    # html attributes
    (
        '<img src=".github/assets/a.svg" width="100%" />',
        f'<img src="{RAW_PREFIX}.github/assets/a.svg" width="100%" />',
    ),
    (
        '<source media="(prefers-color-scheme: dark)" srcset=".github/assets/d.svg" />',
        f'<source media="(prefers-color-scheme: dark)" srcset="{RAW_PREFIX}.github/assets/d.svg" />',
    ),
    (
        '<a href="TrenTorch_Web/README.md">web</a>',
        f'<a href="{BLOB_PREFIX}TrenTorch_Web/README.md">web</a>',
    ),
    # these stay exactly as written
    ("[Quickstart](#quickstart)", "[Quickstart](#quickstart)"),
    ("[Site](https://trentorch.com)", "[Site](https://trentorch.com)"),
    ("[Mail](mailto:a@b.co)", "[Mail](mailto:a@b.co)"),
    ('<a href="https://x.dev">x</a>', '<a href="https://x.dev">x</a>'),
    ("[Root](/docs)", "[Root](/docs)"),
]


def selftest() -> None:
    for source, expected in SELFTEST_CASES:
        actual = convert(source)
        assert actual == expected, f"{source!r}: got {actual!r}, wanted {expected!r}"

    backtick_block = '```bash\n[a](b.md)\n<img src="x.png">\n```\n[a](b.md)'
    expected_block = f'```bash\n[a](b.md)\n<img src="x.png">\n```\n[a]({BLOB_PREFIX}b.md)'
    assert convert(backtick_block) == expected_block, "backtick fence"

    tilde_block = "~~~\n[a](b.md)\n~~~"
    assert convert(tilde_block) == tilde_block, "tilde fence"

    sample = (
        '<picture><source srcset=".github/assets/h.svg"/>'
        '<img src=".github/assets/h.svg"/></picture>\n[A](a.md) [B](#b)'
    )
    once = convert(sample)
    assert 'src=".github' not in once and "](a.md)" not in once, once
    assert convert(once) == once, "a second pass must change nothing"

    print(f"selftest ok ({len(SELFTEST_CASES) + 4} checks)")


def main(argv: list[str]) -> int:
    if argv == ["--selftest"]:
        selftest()
        return 0
    if len(argv) != 2:
        print(__doc__)
        return 2
    source_path, target_path = (Path(item) for item in argv)
    text = source_path.read_text(encoding="utf-8")
    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_text(convert(text), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
