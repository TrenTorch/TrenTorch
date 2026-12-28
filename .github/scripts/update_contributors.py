#!/usr/bin/env python3
"""Keep the contributor sections of README.md in step with GitHub.

The README has two generated sections: "Team Engineers" (the maintainers) and
"Open-Source Contributors" (everyone else). This script rebuilds both from the
GitHub API. It also refreshes the problem count and the contributors badge.

Who gets a place:
  * Someone needs at least one merged pull request, either as the author or as
    a `Co-authored-by:` credit on a commit inside a merged pull request.
  * A pull request that was closed without merging earns nothing, and neither
    does opening an issue by itself. Issues are still counted next to a name.
  * Bots never appear.

Each person keeps the name and intro line already written in the README. A
first-time contributor gets a neutral placeholder intro, because nobody should
have a biography made up for them.

Run by .github/workflows/update-contributors.yml, which provides GH_TOKEN for
the `gh` command line tool. `--selftest` runs offline checks only.
"""

import base64
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------

REPO = "TrenTorch/TrenTorch"
ROOT = Path(__file__).resolve().parent.parent.parent
README_FILE = ROOT / "README.md"
USER_AGENT = "TrenTorch-README-Updater"

# Intro lines: one or two short lines joined with <br />, no full stop, and "&"
# in place of "and". The first line says where the person studies or works and
# the second is a tagline, for example "IIT Guwahati<br />Catches bugs & ships fast".
LINE_BREAK = "<br />"
DEFAULT_INTRO = "Spots bugs, fixes them & contributes"
# Placeholders written by older versions of this script; they are upgraded to
# DEFAULT_INTRO so the whole grid reads the same.
OLD_DEFAULT_INTROS = {"Spots bugs, corrects them and contributes"}

# Contributor grid layout
GRID_COLUMNS = 4
AVATAR_SOURCE_PX = 192  # size of the photo embedded in each SVG
AVATAR_SHOWN_PX = 96  # size it is displayed at in the README
AVATAR_DIR = ".github/assets/avatars"  # relative to the repository root

# Team card layout. The card is a larger squircle photo with the name on a
# fading strip, drawn inside a transparent margin so table borders keep away.
TEAM_COLUMNS = 2
TEAM_SHOWN_PX = 176
CARD_PX = 256
CARD_MARGIN = 24
CARD_GAP = 6

# Names that should replace whatever the README or GitHub says.
DISPLAY_NAMES = {"maanas1234": "Maanas Tyagi"}

# Own pictures stored in the repo, used instead of the GitHub avatar. Paths are
# relative to README.md.
AVATAR_OVERRIDES = {
    "Shashank-Tripathi-07": ".github/assets/rocky-avatar.png",
}

# The two code owners always open the Team Engineers table, in this order.
# Everyone else, in both grids, is sorted by activity.
CODE_OWNERS = ["maanas1234", "aadityansha06"]

# Roles. PROJECT_LEADS and CORE_ENGINEERS mirror the roster in
# maintainer-badge.yml, so change both together. Anyone else with Maintain or
# Admin permission on the repo is a "Maintainer"; people without either have no
# role line.
PROJECT_LEADS = {"maanas1234", "aadityansha06"}
CORE_ENGINEERS = {"yashanand12ssdn-ops"}
TEAM_ROLES = {"Principal Maintainer", "Maintainer", "Core Engineer"}

# The label printed under a team member's card. The role above still decides
# who is on the team; this only changes the wording.
TEAM_TITLES = {
    "maanas1234": "Principal Maintainer & Core Engineer",
    "aadityansha06": "Principal Maintainer & Growth Lead",
}

# These maintainers are listed with the contributors and shown without a role.
LISTED_AS_CONTRIBUTORS = {"Shashank-Tripathi-07", "ShivtejG236"}

# The home page's meta description states the problem count ("2,191+ free
# problems"), and the README follows it. SITE_STATS_URL can point elsewhere
# for testing.
SITE_STATS_URL = os.environ.get("SITE_STATS_URL", "https://trentorch.com/")
PROBLEM_COUNT = re.compile(r"([0-9][0-9,]*)\+? free problems")
PROBLEM_COUNT_MARKERS = re.compile(r"(<!-- question-count -->)[^<]*(<!-- /question-count -->)")

# Pull requests the workflow opens on its nightly run use this branch prefix.
# The update PR is opened with a maintainer's token, so GitHub credits it to
# that person like any merged PR. One opened right after a real merge is fine
# to count: it is part of the work of keeping the grid current. A nightly one is
# tied to nobody's work, and counting it would add a PR to the token owner every
# night. Worse, the count printed in the README would grow, which changes the
# README, which makes the next night open another. The workflow names those
# branches with this prefix, and the head ref name survives branch deletion.
NIGHTLY_BRANCH_PREFIX = "update-contributors-nightly-"

# Nightly PRs opened before that prefix existed carry the plain
# `update-contributors-` prefix and cannot be told apart from the others. They
# were counted from the workflow's run history; the list is closed.
EARLIER_NIGHTLY_PRS = {"ShivtejG236": 7, "Shashank-Tripathi-07": 17}

# `Co-authored-by:` trailers count like authorship, but only in GitHub's own
# noreply form (`id+login@users.noreply.github.com`), the one shape that gives
# a login without another API call.
CO_AUTHOR_TRAILER = re.compile(
    # A trailer is text anyone can type, and the login ends up as HTML in the
    # README, so only the characters GitHub allows in a login are accepted.
    r"^Co-authored-by:\s*.*?<\d+\+([A-Za-z0-9-]{1,39})@users\.noreply\.github\.com>",
    re.MULTILINE,
)

# ---------------------------------------------------------------------------
# Reading the existing README
# ---------------------------------------------------------------------------

CONTRIBUTORS_BADGE = re.compile(
    r"\[!\[Contributors\]\(https://img\.shields\.io/badge/contributors-\d+-orange\.svg\)\]\([^)]*\)"
)

# One table cell. Captures: login, image alt text, optional <b>name</b>, intro.
#   * Team cards print the name inside the picture, so <b>name</b> may be
#     missing and the alt text is the name then.
#   * A role line, <sub><strong>Role</strong></sub>, may sit between name and
#     intro. It has to be skipped explicitly: the intro pattern below cannot
#     cross a "<strong>" because it excludes "<". Missing this once replaced
#     every real name and bio with the raw login. People with no role have no
#     such line, hence the optional group.
GRID_CELL = re.compile(
    r'<a href="https://github\.com/([^"]+)">'
    r'<img[^>]*alt="([^"]*)"\s*/?>'
    r"</a>\s*<br\s*/?>\s*"
    r"(?:<b>([^<]+)</b>\s*<br\s*/?>\s*)?"
    r"(?:<sub><strong>[^<]*</strong></sub>\s*<br\s*/?>\s*)?"
    r"<sub>((?:[^<]|<br\s*/?>)*)</sub>",
    re.DOTALL,
)

# Each generated section runs from its heading to the next "---" divider; the
# team section stops at the contributors heading.
TEAM_SECTION = re.compile(
    r"(## Team Engineers\n\n).*?(\n\n---\n\n## Open-Source Contributors)",
    re.DOTALL,
)
CONTRIBUTORS_SECTION = re.compile(
    r"(## Open-Source Contributors\n\n).*?(\n\n---)",
    re.DOTALL,
)


def tidy_intro(intro: str) -> str:
    """Apply the intro conventions: single <br /> breaks, no trailing full
    stop, escaped ampersands, and the old placeholder upgraded."""
    intro = re.sub(r"\s*<br\s*/?>\s*", LINE_BREAK, intro.strip())
    intro = intro.rstrip(". ").strip()
    intro = re.sub(r"&(?!#?\w+;)", "&amp;", intro)
    if intro in OLD_DEFAULT_INTROS:
        return DEFAULT_INTRO
    return intro


def read_existing_people(readme: str) -> dict:
    """{login: (name, intro)} taken from the grids already in the README, so a
    new run does not overwrite hand-written text with placeholders."""
    people = {}
    for login, alt_text, bold_name, intro in GRID_CELL.findall(readme):
        people[login] = ((bold_name or alt_text).strip(), tidy_intro(intro))
    return people


# ---------------------------------------------------------------------------
# Talking to GitHub
# ---------------------------------------------------------------------------


def run_gh_json(arguments, tries=3):
    """Run `gh` and parse its JSON output, retrying short network failures."""
    for attempt in range(1, tries + 1):
        try:
            finished = subprocess.run(
                ["gh", *arguments],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                check=True,
            )
        except subprocess.CalledProcessError:
            if attempt == tries:
                raise
            time.sleep(2 * attempt)
        else:
            return json.loads(finished.stdout)


def is_bot(login: str) -> bool:
    """GitHub bot accounts end in "[bot]"; Copilot appears under its plain name."""
    lowered = login.lower()
    return lowered.endswith("[bot]") or lowered == "copilot"


def find_role(login: str):
    if login in PROJECT_LEADS:
        return "Principal Maintainer"
    if login in CORE_ENGINEERS:
        return "Core Engineer"
    try:
        permission = subprocess.run(
            ["gh", "api", f"repos/{REPO}/collaborators/{login}/permission", "--jq", ".role_name"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=True,
        ).stdout.strip()
    except subprocess.CalledProcessError:
        return None  # not a collaborator any more, so no role line
    return "Maintainer" if permission in ("maintain", "admin") else None


def co_author_logins(pr_number: int) -> set:
    details = run_gh_json(["pr", "view", str(pr_number), "--repo", REPO, "--json", "commits"])
    found = set()
    for commit in details.get("commits", []):
        found.update(CO_AUTHOR_TRAILER.findall(commit.get("messageBody") or ""))
    return found


def is_nightly_update(pr: dict) -> bool:
    return (pr.get("headRefName") or "").startswith(NIGHTLY_BRANCH_PREFIX)


def earns_credit(pr: dict) -> bool:
    """Only a merged pull request from a person counts. `gh pr list --state
    all` also returns open and rejected ones, and counting those once gave
    credit for work a maintainer had turned down."""
    return (
        pr.get("state") == "MERGED"
        and not pr["author"].get("is_bot")
        and not is_nightly_update(pr)
    )


def subtract_earlier_nightly_prs(tally: dict) -> dict:
    """Take the closed list of earlier nightly PRs off the token owners' totals
    (in place), never going below zero."""
    for login, extra in EARLIER_NIGHTLY_PRS.items():
        if login in tally:
            tally[login]["prs"] = max(0, tally[login]["prs"] - extra)
    return tally


def keep_people_with_merged_prs(tally: dict) -> dict:
    """Drop everyone with no merged PR. Their issues still show as a count for
    people who stay, but issues alone do not earn a place."""
    return {login: numbers for login, numbers in tally.items() if numbers["prs"] > 0}


def count_activity() -> dict:
    prs = run_gh_json(
        [
            "pr", "list", "--repo", REPO, "--state", "all", "--limit", "1000",
            "--json", "number,author,state,headRefName",
        ]
    )
    issues = run_gh_json(
        ["issue", "list", "--repo", REPO, "--state", "all", "--limit", "1000", "--json", "author"]
    )

    tally = {}

    def entry(login):
        return tally.setdefault(login, {"issues": 0, "prs": 0})

    for pr in prs:
        if not earns_credit(pr):
            continue
        author = pr["author"]["login"]
        entry(author)["prs"] += 1
        for helper in co_author_logins(pr["number"]):
            if helper != author and not is_bot(helper):
                entry(helper)["prs"] += 1

    for issue in issues:
        if not issue["author"].get("is_bot"):
            entry(issue["author"]["login"])["issues"] += 1

    return keep_people_with_merged_prs(subtract_earlier_nightly_prs(tally))


# ---------------------------------------------------------------------------
# Ordering
# ---------------------------------------------------------------------------


def activity_order(login: str, tally: dict):
    """Sort key: most merged PRs plus issues first, then most PRs, then name."""
    numbers = tally.get(login, {"prs": 0, "issues": 0})
    return (-(numbers["prs"] + numbers["issues"]), -numbers["prs"], login.lower())


def divide_team(logins, roles: dict, tally: dict):
    """Return (team, contributors). The code owners come first in the team in
    the fixed order, then the other team members by activity. Contributors are
    ordered by activity as well."""

    def team_order(login):
        if login in CODE_OWNERS:
            return (0, CODE_OWNERS.index(login), ())
        return (1, 0, activity_order(login, tally))

    on_team = [login for login in logins if roles.get(login) in TEAM_ROLES]
    others = [login for login in logins if roles.get(login) not in TEAM_ROLES]
    return sorted(on_team, key=team_order), sorted(others, key=lambda login: activity_order(login, tally))


# ---------------------------------------------------------------------------
# Pictures
# ---------------------------------------------------------------------------


def squircle_outline(size: int, exponent: float = 5.0, points: int = 120) -> str:
    """SVG path for a superellipse that fills a size x size box. An exponent of
    2 gives a circle and larger values approach a square; 5 gives the soft
    corners seen on phone icons."""
    half = size / 2
    coordinates = []
    for step in range(points):
        angle = 2 * math.pi * step / points
        cosine, sine = math.cos(angle), math.sin(angle)
        x = half + half * math.copysign(abs(cosine) ** (2 / exponent), cosine)
        y = half + half * math.copysign(abs(sine) ** (2 / exponent), sine)
        coordinates.append(f"{x:.2f},{y:.2f}")
    return "M" + " L".join(coordinates) + " Z"


def avatar_svg(photo: bytes, mime: str, size: int = AVATAR_SOURCE_PX) -> str:
    """A standalone SVG with the photo clipped to a squircle and a faint
    outline that shows on both the light and dark GitHub themes. GitHub strips
    CSS from READMEs, so the rounding has to live inside the image."""
    outline = squircle_outline(size)
    encoded = base64.b64encode(photo).decode("ascii")
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'width="{size}" height="{size}" viewBox="0 0 {size} {size}">'
        f'<defs><clipPath id="s"><path d="{outline}"/></clipPath></defs>'
        f'<image width="{size}" height="{size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#s)" '
        f'xlink:href="data:{mime};base64,{encoded}"/>'
        f'<path d="{outline}" fill="none" stroke="#8b949e" stroke-opacity="0.45" stroke-width="2"/>'
        f"</svg>\n"
    )


def team_card_svg(photo: bytes, mime: str, name: str, size: int = CARD_PX, margin: int = CARD_MARGIN) -> str:
    """A team card: a large squircle photo whose bottom fifth fades to black
    behind the person's name, set inside a transparent margin. The text has to
    be inside the SVG because GitHub drops CSS from READMEs."""
    outline = squircle_outline(size)
    card_width = size + 2 * margin
    card_height = size + margin + CARD_GAP
    fade_height = size * 0.2
    encoded = base64.b64encode(photo).decode("ascii")
    label = name.replace("&", "&amp;").replace("<", "&lt;")
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'width="{card_width}" height="{card_height}" viewBox="0 0 {card_width} {card_height}">'
        f'<defs><clipPath id="c"><path d="{outline}"/></clipPath>'
        f'<linearGradient id="g" x1="0" y1="1" x2="0" y2="0">'
        f'<stop offset="0" stop-color="#000" stop-opacity="1"/>'
        f'<stop offset="0.5" stop-color="#000" stop-opacity="0.88"/>'
        f'<stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>'
        f'<g transform="translate({margin} {margin})">'
        f'<g clip-path="url(#c)"><image width="{size}" height="{size}" preserveAspectRatio="xMidYMid slice" '
        f'xlink:href="data:{mime};base64,{encoded}"/>'
        f'<rect y="{size - fade_height:.1f}" width="{size}" height="{fade_height + 1:.1f}" fill="url(#g)"/></g>'
        f'<text x="{size / 2}" y="{size - 17}" text-anchor="middle" '
        f'font-family="-apple-system,Segoe UI,Helvetica,Arial,sans-serif" font-size="22" font-weight="700" '
        f'fill="#fff">{label}</text>'
        f'<path d="{outline}" fill="none" stroke="#8b949e" stroke-opacity="0.45" stroke-width="2"/></g></svg>\n'
    )


def fetch_github_photo(login: str, pixels: int):
    """(bytes, mime type) of a GitHub profile photo, or None if unavailable."""
    url = f"https://avatars.githubusercontent.com/{login}?s={pixels}&v=4"
    try:
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(request, timeout=20) as response:
            mime = response.headers.get_content_type()
            data = response.read()
    except OSError as error:
        print(f"warning: could not fetch the avatar for {login} ({error})", file=sys.stderr)
        return None
    if data and mime.startswith("image/"):
        return data, mime
    return None


def picture_for(login: str, card_name: str = "") -> str:
    """Write the person's SVG under AVATAR_DIR and return the path to put in
    the README. With card_name the larger team card is written. When the photo
    cannot be fetched, reuse the SVG from the previous run, or else link the
    plain GitHub avatar."""
    safe_name = re.sub(r"[^A-Za-z0-9-]", "", login) or "unknown"
    suffix = "-card" if card_name else ""
    relative_path = f"{AVATAR_DIR}/{safe_name}{suffix}.svg"
    destination = ROOT / relative_path

    own_picture = AVATAR_OVERRIDES.get(login)
    if own_picture:
        source = ROOT / own_picture
        mime = "image/png" if source.suffix == ".png" else "image/jpeg"
        photo = (source.read_bytes(), mime)
    else:
        photo = fetch_github_photo(login, CARD_PX if card_name else AVATAR_SOURCE_PX)

    if photo is None:
        if destination.exists():
            return relative_path
        return f"https://avatars.githubusercontent.com/{login}?v=4"

    svg = team_card_svg(*photo, card_name) if card_name else avatar_svg(*photo)
    destination.parent.mkdir(parents=True, exist_ok=True)
    if not destination.exists() or destination.read_text(encoding="utf-8") != svg:
        destination.write_text(svg, encoding="utf-8")
    return relative_path


# ---------------------------------------------------------------------------
# Problem count
# ---------------------------------------------------------------------------


def read_problem_count(page: str):
    """The number in "2,191+ free problems" on the home page, or None when the
    page does not say or the number is not believable."""
    found = PROBLEM_COUNT.search(page)
    if found is None:
        return None
    number = int(found.group(1).replace(",", ""))
    return number if 0 < number <= 1_000_000 else None


def fetch_problem_count():
    """The live count, or None when it cannot be read. The README then keeps
    the number it already has."""
    try:
        request = urllib.request.Request(SITE_STATS_URL, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(request, timeout=20) as response:
            number = read_problem_count(response.read().decode("utf-8", "replace"))
    except OSError as error:
        print(f"warning: could not fetch the problem count ({error}); leaving it unchanged", file=sys.stderr)
        return None
    if number is None:
        print("warning: unexpected response for the problem count; leaving it unchanged", file=sys.stderr)
    return number


def write_problem_count(readme: str, number: int):
    """Put number between each pair of markers. Returns (text, markers_found)."""
    return PROBLEM_COUNT_MARKERS.subn(lambda match: f"{match.group(1)}{number}{match.group(2)}", readme)


# ---------------------------------------------------------------------------
# Building the HTML tables
# ---------------------------------------------------------------------------


def render_table(
    logins,
    tally: dict,
    known: dict,
    roles: dict,
    columns: int = GRID_COLUMNS,
    shown_px: int = AVATAR_SHOWN_PX,
    cards: bool = False,
) -> str:
    column_width = round(100 / columns, 2)
    cells = []
    for login in logins:
        numbers = tally[login]
        name, intro = known.get(login, (login, DEFAULT_INTRO))
        name = DISPLAY_NAMES.get(login, name)
        picture = picture_for(login, name if cards else "")

        # A card has padding around the photo, so its canvas is shown larger to
        # keep the photo itself at shown_px.
        if cards:
            image_width = round((CARD_PX + 2 * CARD_MARGIN) * shown_px / CARD_PX)
            image_height = round((CARD_PX + CARD_MARGIN + CARD_GAP) * shown_px / CARD_PX)
            name_line = ""
            bottom_space = "        <br />\n        &nbsp;\n"
        else:
            image_width = image_height = shown_px
            name_line = f"        <b>{name}</b>\n        <br />\n"
            bottom_space = ""

        role = TEAM_TITLES.get(login, roles.get(login))
        role_line = ""
        if role:
            role_line = f"        <sub><strong>{role.replace('&', '&amp;')}</strong></sub>\n        <br />\n"
        stats = f"Issues: {numbers['issues']} &middot; PRs: {numbers['prs']}"

        cells.append(
            f'      <td align="center" valign="top" width="{column_width}%">\n'
            f'        <a href="https://github.com/{login}">'
            f'<img src="{picture}" width="{image_width}" height="{image_height}" alt="{name}"/></a>\n'
            f"        <br />\n"
            f"{name_line}"
            f"{role_line}"
            f"        <sub>{intro}</sub>\n"
            f"        <br />\n"
            f"        <sub>{stats}</sub>\n"
            f"{bottom_space}"
            f"      </td>"
        )

    # Every row gets its own <tbody>, because GitHub shades each even <tr>
    # inside a <tbody> and that would stripe the grid. The wrapping div centres
    # the table so a short last row sits in the middle.
    bodies = []
    for start in range(0, len(cells), columns):
        row = "\n".join(cells[start : start + columns])
        bodies.append(f"  <tbody>\n    <tr>\n{row}\n    </tr>\n  </tbody>")
    return '<div align="center">\n\n<table>\n' + "\n".join(bodies) + "\n</table>\n\n</div>"


TEAM_BLURB = (
    "The maintainers, code owners first and then most active first (PRs plus issues). "
    "Counts are recomputed whenever a PR merges, from real issue and PR activity via "
    "[`.github/workflows/update-contributors.yml`](.github/workflows/update-contributors.yml).\n\n"
)

CONTRIBUTORS_BLURB = (
    "Everyone else who has had a PR merged, most active first (PRs plus issues), or is credited "
    "as a `Co-authored-by:` on one. Want to show up here? Get a PR merged, or get credited as a "
    "co-author on someone else's: the first-contribution bot will say hello on your first PR, and "
    "this grid updates automatically after it merges. A closed-without-merging PR doesn't count, "
    "and neither does an issue on its own.\n\n"
)


def render_sections(tally: dict, known: dict, roles: dict):
    """Return (team_markdown, contributors_markdown), each a blurb and a table."""
    # People listed only as contributors are shown with no role.
    shown_roles = {
        login: (None if login in LISTED_AS_CONTRIBUTORS else role) for login, role in roles.items()
    }
    team, contributors = divide_team(list(tally), shown_roles, tally)

    team_markdown = TEAM_BLURB + render_table(
        team, tally, known, shown_roles, TEAM_COLUMNS, TEAM_SHOWN_PX, cards=True
    )
    # The contributor grid keeps growing, so it is folded away to stop it
    # pushing the rest of the README far down the page.
    contributors_markdown = (
        CONTRIBUTORS_BLURB
        + f"<details>\n<summary>Show all {len(contributors)} contributors</summary>\n\n"
        + render_table(contributors, tally, known, shown_roles)
        + "\n\n</details>"
    )
    return team_markdown, contributors_markdown


# ---------------------------------------------------------------------------
# Offline self-checks (run by the workflow before README.md is touched)
# ---------------------------------------------------------------------------


def check_reading_grid() -> bool:
    """A cell with a role line must still yield its real name and intro. This
    once failed and replaced everyone's details with their logins."""
    with_role = (
        '<a href="https://github.com/octocat"><img src="x.png" alt="Octo Cat"/></a>\n'
        "<br />\n"
        "<b>Octo Cat</b>\n"
        "<br />\n"
        "<sub><strong>Maintainer</strong></sub>\n"
        "<br />\n"
        "<sub>IIT Guwahati<br />Builds things &amp; ships.</sub>\n"
        "<br />\n"
        "<sub>Issues: 1 &middot; PRs: 2</sub>"
    )
    card_cell = (
        '<a href="https://github.com/octocat"><img src="c.svg" width="204" alt="Octo Cat"/></a>\n<br />\n'
        "<sub><strong>Maintainer</strong></sub>\n<br />\n<sub>Builds things</sub>\n<br />\n<sub>Issues: 1</sub>"
    )
    plain = avatar_svg(b"x", "image/png")
    card = team_card_svg(b"x", "image/png", "A & B")
    problems = []
    if read_existing_people(with_role).get("octocat") != ("Octo Cat", "IIT Guwahati<br />Builds things &amp; ships"):
        problems.append("name and intro with a role line")
    if read_existing_people(card_cell).get("octocat") != ("Octo Cat", "Builds things"):
        problems.append("team card cell")
    if tidy_intro("Spots bugs, corrects them and contributes") != DEFAULT_INTRO:
        problems.append("old placeholder intro")
    if "<clipPath" not in plain or "data:image/png;base64,eA==" not in plain:
        problems.append("avatar svg")
    if "linearGradient" not in card or "A &amp; B" not in card:
        problems.append("team card svg")
    return report("grid reading", problems)


def check_credit_rules() -> bool:
    person = {"login": "someone", "is_bot": False}
    nightly = {
        "author": {"login": "token-owner", "is_bot": False},
        "state": "MERGED",
        "headRefName": f"{NIGHTLY_BRANCH_PREFIX}1793000000",
    }
    cases = [
        ("a merged PR", {"author": person, "state": "MERGED"}, True),
        ("a PR closed without merging", {"author": person, "state": "CLOSED"}, False),
        ("an open PR", {"author": person, "state": "OPEN"}, False),
        ("a merged PR by a bot", {"author": {"login": "b", "is_bot": True}, "state": "MERGED"}, False),
        ("an update PR after a real merge", {**nightly, "headRefName": "update-contributors-1793000000"}, True),
        ("an update PR from the nightly run", nightly, False),
    ]
    problems = [label for label, pr, expected in cases if earns_credit(pr) is not expected]
    return report("credit rules", problems)


def check_earlier_nightly_prs() -> bool:
    owner = next(iter(EARLIER_NIGHTLY_PRS))
    owed = EARLIER_NIGHTLY_PRS[owner]
    tally = {owner: {"issues": 1, "prs": owed + 5}, "other": {"issues": 0, "prs": 5}}
    subtract_earlier_nightly_prs(tally)
    floor = subtract_earlier_nightly_prs({owner: {"issues": 0, "prs": 1}})
    problems = []
    if tally != {owner: {"issues": 1, "prs": 5}, "other": {"issues": 0, "prs": 5}}:
        problems.append("subtraction")
    if floor[owner]["prs"] != 0:
        problems.append("floor at zero")
    return report("earlier nightly PRs", problems)


def check_co_authors() -> bool:
    message = (
        "Fixes the thing.\n\n"
        "Co-authored-by: Shreya <293188706+Shreyacodess20@users.noreply.github.com>\n"
        "Co-authored-by: Someone Else <someone@example.com>\n"
        'Co-authored-by: x <1+x"><img src=//evil.example/p@users.noreply.github.com>\n'
        "Co-authored-by: x <2+two words@users.noreply.github.com>\n"
    )
    found = set(CO_AUTHOR_TRAILER.findall(message))
    return report("co-author trailers", [] if found == {"Shreyacodess20"} else [f"got {found!r}"])


def check_issue_only_people() -> bool:
    tally = {"asks-only": {"issues": 5, "prs": 0}, "author": {"issues": 2, "prs": 1}}
    kept = keep_people_with_merged_prs(tally)
    return report("issue-only people", [] if kept == {"author": {"issues": 2, "prs": 1}} else [f"got {kept!r}"])


def check_ordering() -> bool:
    roles = {
        "aadityansha06": "Maintainer",
        "teammate": "Maintainer",
        "maanas1234": "Principal Maintainer",
        "JashT14": None,
        "outsider": None,
        "newcomer": None,
    }
    tally = {
        "aadityansha06": {"prs": 5, "issues": 1},
        "teammate": {"prs": 9, "issues": 0},
        "maanas1234": {"prs": 5, "issues": 3},
        "JashT14": {"prs": 2, "issues": 2},
        "outsider": {"prs": 1, "issues": 0},
        "newcomer": {"prs": 3, "issues": 0},
    }
    shuffled = ["outsider", "aadityansha06", "teammate", "newcomer", "maanas1234", "JashT14"]
    team, others = divide_team(shuffled, roles, tally)
    problems = []
    if team != ["maanas1234", "aadityansha06", "teammate"]:
        problems.append(f"team order {team!r}")
    if others != ["JashT14", "newcomer", "outsider"]:
        problems.append(f"contributor order {others!r}")
    if not all(find_role(owner) == "Principal Maintainer" for owner in CODE_OWNERS):
        problems.append("code owner role")
    if not (is_bot("dependabot[bot]") and is_bot("Copilot") and not is_bot("JashT14")):
        problems.append("bot detection")
    return report("ordering", problems)


def check_contributor_only_listing() -> bool:
    tally = {
        "Shashank-Tripathi-07": {"prs": 2, "issues": 0},
        "ShivtejG236": {"prs": 1, "issues": 0},
        "maanas1234": {"prs": 5, "issues": 3},
        "newcomer": {"prs": 3, "issues": 0},
    }
    roles = {
        "Shashank-Tripathi-07": "Principal Maintainer",
        "ShivtejG236": "Maintainer",
        "maanas1234": "Maintainer",
        "newcomer": None,
    }
    known = {login: (login, DEFAULT_INTRO) for login in tally}

    # render_sections would download photos and write SVG files, so swap in a
    # stand-in for the duration of this check.
    global picture_for
    real_picture_for = picture_for
    picture_for = lambda login, card_name="": f"{AVATAR_DIR}/{login}.svg"  # noqa: E731
    try:
        team_text, contributors_text = render_sections(tally, known, roles)
    finally:
        picture_for = real_picture_for

    expectations = {
        "owner on the team": "github.com/maanas1234" in team_text,
        "Rocky not on the team": "github.com/Shashank-Tripathi-07" not in team_text,
        "Shivtej not on the team": "github.com/ShivtejG236" not in team_text,
        "Rocky listed": "github.com/Shashank-Tripathi-07" in contributors_text,
        "Shivtej listed": "github.com/ShivtejG236" in contributors_text,
        "no role line": "Maintainer" not in contributors_text,
        "summary count": "Show all 3 contributors" in contributors_text,
    }
    return report("contributor-only listing", [label for label, ok in expectations.items() if not ok])


def check_problem_count() -> bool:
    sample = "| **What** | <!-- question-count -->350+<!-- /question-count --> coding problems |"
    rewritten, markers = write_problem_count(sample, 1647)
    expectations = {
        "number with comma": read_problem_count('<meta name="description" content="Top 1%. 2,191+ free problems in ML">') == 2191,
        "plain number": read_problem_count("1647 free problems") == 1647,
        "error page": read_problem_count('{"error":"x"}') is None,
        "no number": read_problem_count("not a page") is None,
        "zero": read_problem_count("0 free problems") is None,
        "marker count": markers == 1,
        "marker content": "<!-- question-count -->1647<!-- /question-count -->" in rewritten,
        "no markers": write_problem_count("no markers", 5)[1] == 0,
    }
    return report("problem count", [label for label, ok in expectations.items() if not ok])


def report(title: str, problems) -> bool:
    if problems:
        print(f"selftest failed: {title}: {', '.join(problems)}", file=sys.stderr)
        return False
    return True


def selftest() -> bool:
    checks = [
        check_reading_grid,
        check_credit_rules,
        check_earlier_nightly_prs,
        check_co_authors,
        check_issue_only_people,
        check_ordering,
        check_contributor_only_listing,
        check_problem_count,
    ]
    # Run them all so every failure is printed, not just the first.
    results = [check() for check in checks]
    passed = all(results)
    print("selftest passed" if passed else "selftest FAILED", file=sys.stdout if passed else sys.stderr)
    return passed


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


def main() -> int:
    if "--selftest" in sys.argv:
        return 0 if selftest() else 1

    if not README_FILE.exists():
        print("README.md not found", file=sys.stderr)
        return 1

    original = README_FILE.read_text(encoding="utf-8")
    tally = count_activity()
    known = read_existing_people(original)
    roles = {login: find_role(login) for login in tally}
    team_markdown, contributors_markdown = render_sections(tally, known, roles)

    updated, replaced = TEAM_SECTION.subn(
        lambda match: match.group(1) + team_markdown + match.group(2), original, count=1
    )
    if replaced == 0:
        print(
            "Could not find the '## Team Engineers' section followed by '## Open-Source Contributors' in README.md",
            file=sys.stderr,
        )
        return 1
    updated, replaced = CONTRIBUTORS_SECTION.subn(
        lambda match: match.group(1) + contributors_markdown + match.group(2), updated, count=1
    )
    if replaced == 0:
        print("Could not find the '## Open-Source Contributors' section in README.md", file=sys.stderr)
        return 1

    badge = (
        f"[![Contributors](https://img.shields.io/badge/contributors-{len(tally)}-orange.svg)]"
        f"(#team-engineers)"
    )
    updated = CONTRIBUTORS_BADGE.sub(badge, updated)

    problem_count = fetch_problem_count()
    if problem_count is not None:
        updated, markers = write_problem_count(updated, problem_count)
        if markers == 0:
            print("Could not find the question-count markers in README.md", file=sys.stderr)
            return 1

    if updated.strip() == original.strip():
        print("No changes")
    else:
        README_FILE.write_text(updated, encoding="utf-8")
        print("README.md updated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
