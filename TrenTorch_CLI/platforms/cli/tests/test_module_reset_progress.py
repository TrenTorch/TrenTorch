"""How `tren module reset` (one module or --all) changes saved progress."""

import json
from argparse import Namespace
from datetime import datetime
from io import StringIO
from unittest.mock import Mock

import pytest
from rich.console import Console

from platforms.cli.core import atomic_io
from platforms.cli.core.config import CLIConfig
from platforms.cli.processes.module_workflow import reset

EMPTY_PROGRESS = {"version": "1.0", "started_modules": [], "completed_modules": [], "last_worked": None}
EMPTY_MILESTONES = {"version": "1.0", "completed_milestones": [], "completion_dates": {}}
MODULES = {"01": "01_tensor", "02": "02_activations"}


class Setup:
    def __init__(self, root, command, converter, output):
        self.root = root
        self.command = command
        self.converter = converter
        self.output = output
        self.progress_file = root / "user_data" / "progress.json"
        self.milestones_file = root / "user_data" / "milestones.json"

    def reset(self, *, everything=False, force=True):
        """Run the command; the single-module form always targets module 1."""
        return self.command.run(Namespace(module_number="1", all=everything, force=force))

    def seed(self, progress_text=None, milestones_text=None):
        self.progress_file.parent.mkdir(exist_ok=True)
        if progress_text is not None:
            self.progress_file.write_text(progress_text, encoding="utf-8")
        if milestones_text is not None:
            self.milestones_file.write_text(milestones_text, encoding="utf-8")

    def progress(self):
        return json.loads(self.progress_file.read_text(encoding="utf-8"))

    @property
    def printed(self):
        return self.output.getvalue()


@pytest.fixture
def setup(tmp_path, monkeypatch):
    for folder in MODULES.values():
        (tmp_path / "data" / "src" / folder).mkdir(parents=True)
    monkeypatch.setattr(reset, "get_module_mapping", lambda: dict(MODULES))
    converter = Mock(return_value=True)
    monkeypatch.setattr(reset, "convert_py_to_notebook", converter)
    output = StringIO()
    command = reset.ModuleResetCommand(CLIConfig.from_project_root(tmp_path))
    command.console = Console(file=output, width=160, no_color=True)
    return Setup(tmp_path, command, converter, output)


both_scopes = pytest.mark.parametrize("everything", [False, True], ids=["one-module", "all-modules"])


@both_scopes
def test_progress_file_is_created_when_there_was_none(setup, everything):
    started = datetime.now()

    assert setup.reset(everything=everything) == 0

    saved = setup.progress()
    stamp = datetime.fromisoformat(saved.pop("last_updated"))
    assert started <= stamp <= datetime.now()
    assert saved == EMPTY_PROGRESS
    assert setup.converter.call_count == (len(MODULES) if everything else 1)
    assert setup.milestones_file.exists() is everything
    assert "Could not save" not in setup.printed


def test_resetting_one_module_leaves_other_modules_notes_and_milestones_alone(setup):
    before = {
        "version": "1.0",
        "started_modules": ["01", "02"],
        "completed_modules": ["01", "02"],
        "last_worked": "02",
        "last_updated": "2000-01-01T00:00:00",
        "notes": {"02": "Keep my notes"},
    }
    milestones_text = '{"completed_milestones": ["01"], "notes": "keep"}\n'
    setup.seed(json.dumps(before), milestones_text)

    assert setup.reset() == 0

    saved = setup.progress()
    assert saved.pop("last_updated") != before["last_updated"]
    expected = {**before, "started_modules": ["02"], "completed_modules": ["02"]}
    expected.pop("last_updated")
    assert saved == expected
    assert setup.milestones_file.read_text(encoding="utf-8") == milestones_text


def test_reset_all_wipes_progress_and_milestones(setup):
    setup.seed(
        json.dumps({"started_modules": ["01"], "completed_modules": ["01"], "last_worked": "01", "extra": 1}),
        '{"completed_milestones": ["01"], "notes": "gone"}',
    )

    assert setup.reset(everything=True) == 0

    saved = setup.progress()
    saved.pop("last_updated")
    assert saved == EMPTY_PROGRESS
    assert json.loads(setup.milestones_file.read_text(encoding="utf-8")) == EMPTY_MILESTONES


@pytest.mark.parametrize("had_progress", [False, True], ids=["no-file", "has-file"])
def test_failed_conversion_does_not_touch_progress(setup, had_progress):
    setup.converter.return_value = False
    original = '{"completed_modules": ["01", "02"]}\n'
    if had_progress:
        setup.seed(original)

    assert setup.reset() == 1

    assert setup.progress_file.exists() is had_progress
    if had_progress:
        assert setup.progress_file.read_text(encoding="utf-8") == original


def test_unreadable_progress_is_reported_and_replaced_by_a_clean_file(setup):
    setup.seed('{"completed_modules": [')

    assert setup.reset() == 0

    assert "Your saved progress exists but couldn't be read" in setup.printed
    assert str(setup.progress_file) in setup.printed
    assert set(setup.progress()) == {"last_updated"}


@pytest.mark.parametrize("had_progress", [False, True], ids=["no-file", "has-file"])
def test_save_failure_is_reported_and_leaves_no_stray_files(setup, monkeypatch, had_progress):
    original = '{"completed_modules": ["01", "02"]}\n'
    if had_progress:
        setup.seed(original)
    monkeypatch.setattr(atomic_io.os, "replace", Mock(side_effect=OSError("disk unavailable")))

    assert setup.reset() == 0

    assert "Could not save progress.json: disk unavailable" in setup.printed
    assert setup.progress_file.exists() is had_progress
    if had_progress:
        assert setup.progress_file.read_text(encoding="utf-8") == original
    assert list(setup.progress_file.parent.glob(".progress.json.*.tmp")) == []


def test_answering_no_at_the_prompt_changes_nothing(setup, monkeypatch):
    monkeypatch.setattr("builtins.input", lambda _prompt: "n")

    assert setup.reset(force=False) == 0

    setup.converter.assert_not_called()
    assert not setup.progress_file.exists()
