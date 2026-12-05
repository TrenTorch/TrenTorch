"""Shared pytest fixtures for platforms/cli/tests/."""

import os
import shutil
import sys
from pathlib import Path

import pytest

_PROJECT_ROOT = Path(__file__).parent.parent.parent.parent


def _link(src: Path, dst: Path) -> None:
    """Make ``dst`` point at ``src``: a symlink, or on Windows without the
    symlink privilege a directory junction (files are copied instead)."""
    try:
        os.symlink(src, dst, target_is_directory=src.is_dir())
    except OSError:
        if sys.platform != "win32":
            raise
        if src.is_dir():
            import _winapi

            _winapi.CreateJunction(str(src), str(dst))
        else:
            shutil.copy2(src, dst)


@pytest.fixture
def force_first_run(request, tmp_path, monkeypatch):
    """Deterministically force bare `tren`'s "first run" state for the
    duration of a test, regardless of whatever user_data/ state exists in
    this checkout or is created by other tests while this one runs.

    Bare `tren` now launches the TUI directly once user_data/ exists (see
    main.py's --tui shortcut routing), which would hang a subprocess-based
    test waiting on the TUI's interactive event loop. Any test asserting
    on the one-time welcome/quick-start screen instead of the TUI needs
    this fixture so it isn't at the mercy of ambient repo state.

    The test's ``project_root`` is repointed at a throwaway project root
    that links to every entry of the real checkout except user_data/, so
    the CLI (which finds its project root by walking up from the cwd to
    pyproject.toml) sees a genuine first run in an isolated user_data/.
    The real user_data/ is never touched. Earlier versions renamed the real
    directory aside instead, which raced with other pytest-xdist workers:
    any CLI run on another worker recreates user_data/ mid-test, and
    concurrent users of the fixture clobbered each other's backup.
    """
    isolated_root = tmp_path / "project"
    isolated_root.mkdir()
    for entry in _PROJECT_ROOT.iterdir():
        if entry.name.startswith("user_data"):
            continue
        _link(entry, isolated_root / entry.name)

    # setup_method has already run (autouse fixtures are set up first), so
    # this overrides the project_root it assigned from __file__.
    instance = request.instance
    assert instance is not None and hasattr(instance, "project_root"), (
        "force_first_run must be used by a test method of a class whose setup_method sets self.project_root"
    )
    monkeypatch.setattr(instance, "project_root", isolated_root)
    return isolated_root
