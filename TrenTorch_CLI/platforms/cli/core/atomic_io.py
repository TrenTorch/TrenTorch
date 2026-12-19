"""Safe reading and writing of the CLI's JSON state files.

The CLI keeps a few small JSON files (progress.json, milestones.json,
benchmark results). Two things used to go wrong with them:

* Saving. Opening a file for writing empties it straight away. If the
  program died before the new content was written (crash, Ctrl+C, power cut),
  the file stayed empty or half written, and the next read threw away all
  earlier progress. ``atomic_write_json`` writes to a temporary file first and
  swaps it in with ``os.replace``, which is atomic on Linux, macOS and Windows,
  so readers only ever see the old file or the complete new one.

* Loading. A damaged file (hand edit, disk error, an old interrupted save)
  was read as "nothing saved yet" without a word, so a student saw 0 modules
  done and had no idea their data might still be on disk. ``read_json_or_warn``
  still falls back to a default so the CLI keeps working, but it tells the user
  which file was the problem, what went wrong, and to back it up.

  The same applies to a file that is valid JSON with the wrong layout (a list
  where an object belongs, and so on). Callers can pass a ``validate``
  function that checks and repairs the layout; see ``state_schema``.
"""

import json
import os
import sys
import tempfile
from pathlib import Path


def atomic_write_json(path: str | Path, data: object, *, indent: int = 2) -> None:
    """Save ``data`` as JSON at ``path`` so that it is never left half written.

    The folder is created if needed. If anything fails, including while the
    JSON is being produced, an existing file at ``path`` stays as it was and the
    temporary file is removed.
    """
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)

    # Same folder as the target, so the final rename stays on one filesystem.
    handle, temp_path = tempfile.mkstemp(dir=target.parent, prefix=f".{target.name}.", suffix=".tmp")
    swapped_in = False
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as out:
            json.dump(data, out, indent=indent)
        os.replace(temp_path, target)
        swapped_in = True
    finally:
        if not swapped_in:
            try:
                os.unlink(temp_path)
            except OSError:
                pass  # already gone; the original error is what matters


def read_json_or_warn(
    path: str | Path,
    default: object,
    *,
    console=None,
    label: str | None = None,
    validate=None,
) -> object:
    """Load JSON from ``path``; on a problem, say so and return ``default``.

    * File missing: normal on a first run. ``default`` is returned, silently.
    * File unreadable or not valid JSON: a warning with the path and the error
      is shown, then ``default`` is returned.
    * ``validate`` given: it receives the parsed value and returns either
      ``None`` (wrong layout: warn, return ``default``) or
      ``(data, repaired_fields)``. When fields were repaired, a second warning
      lists them, so the user knows the file differed from what was expected.

    ``label`` is the name shown in messages (default: the file name).
    ``console`` is a rich Console to print through; without one the messages go
    to stderr, so they are never lost.
    """
    file = Path(path)
    if not file.exists():
        return default

    shown_name = label or file.name

    try:
        with open(file, encoding="utf-8") as src:
            data = json.load(src)
    except (OSError, json.JSONDecodeError) as problem:
        _warn(
            console,
            [
                (
                    f"⚠️  {shown_name} exists but couldn't be read -- carrying on as if it were empty.",
                    "yellow",
                ),
                (f"   File: {file}", "dim"),
                (f"   Error: {problem}", "dim"),
                ("   Your data may still be inside it. Make a copy of the file before", "dim"),
                ("   running a command that saves, and ask a maintainer how to recover it.", "dim"),
            ],
        )
        return default

    if validate is None:
        return data

    outcome = validate(data)
    if outcome is None:
        _warn(
            console,
            [
                (
                    f"⚠️  {shown_name} is not in the expected format -- carrying on as if it were empty.",
                    "yellow",
                ),
                (f"   File: {file}", "dim"),
                ("   It is valid JSON, but the layout is not what this command needs.", "dim"),
                ("   Make a copy first if you want to keep the original.", "dim"),
            ],
        )
        return default

    data, repaired_fields = outcome
    if repaired_fields:
        _warn(
            console,
            [
                (f"⚠️  {shown_name} had unexpected values -- the invalid fields were reset.", "yellow"),
                (f"   File: {file}", "dim"),
                (f"   Reset: {', '.join(repaired_fields)}", "dim"),
                ("   Everything valid was kept. Copy the file if you want the old values.", "dim"),
            ],
        )
    return data


def _warn(console, lines) -> None:
    """Show warning ``lines``, a list of (text, rich_style) pairs.

    Styles go through ``style=`` and never into the text as ``[tag]`` markup,
    because the text can include file contents or error messages, and any
    square brackets in them would be misread as rich markup.

    ``markup=False`` makes that explicit: rich would otherwise still parse
    brackets inside the text itself.

    ``soft_wrap=True`` stops long paths from being broken in the middle of a
    name to fit the terminal width.
    """
    if console is None:
        for text, _style in lines:
            print(text, file=sys.stderr)
        return
    for text, style in lines:
        console.print(text, style=style, soft_wrap=True, markup=False)
