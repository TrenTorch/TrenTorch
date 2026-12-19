"""read_json_or_warn() and the state-file layout checks.

Reading a state file must never crash the CLI, but it must also never hide a
problem: a damaged progress file used to look exactly like "no progress yet".
These tests pin both halves: the fallback value and the visible warning.
"""

import json
import os
import subprocess
import sys
from io import StringIO
from pathlib import Path

import pytest
from rich.console import Console

from platforms.cli.core.atomic_io import read_json_or_warn
from platforms.cli.core.state_schema import validate_milestones, validate_progress

CLI_ROOT = Path(__file__).resolve().parents[3]  # the folder `platforms` is imported from


def _console(width=120):
    buffer = StringIO()
    return Console(file=buffer, width=width, no_color=True), buffer


def _write(path, text):
    path.write_text(text, encoding="utf-8")
    return path


# --- reading ---------------------------------------------------------------


def test_absent_file_gives_default_and_no_output(tmp_path):
    console, shown = _console()

    result = read_json_or_warn(tmp_path / "progress.json", {"completed_modules": []}, console=console)

    assert result == {"completed_modules": []}
    assert shown.getvalue() == ""


def test_good_file_is_returned_as_is_without_output(tmp_path):
    file = _write(tmp_path / "progress.json", json.dumps({"completed_modules": ["01", "02"]}))
    console, shown = _console()

    assert read_json_or_warn(file, {}, console=console) == {"completed_modules": ["01", "02"]}
    assert shown.getvalue() == ""


def test_truncated_json_warns_with_label_path_and_advice(tmp_path):
    file = _write(tmp_path / "progress.json", '{"completed_modules": ["01"')
    console, shown = _console()

    result = read_json_or_warn(file, {"completed_modules": []}, console=console, label="Your saved progress")

    text = shown.getvalue()
    assert result == {"completed_modules": []}
    assert "Your saved progress exists but couldn't be read" in text
    assert str(file) in text
    assert "copy" in text.lower()


def test_file_that_is_a_directory_is_reported_not_raised(tmp_path):
    folder = tmp_path / "progress.json"
    folder.mkdir()
    console, shown = _console()

    assert read_json_or_warn(folder, "fallback", console=console) == "fallback"
    assert "couldn't be read" in shown.getvalue()


def test_long_path_is_never_split_across_lines(tmp_path):
    """On CI the temp path was long enough to be wrapped inside the file name."""
    deep = tmp_path.joinpath("one_level", "another_level", "yet_another", "and_more", "deepest_level")
    deep.mkdir(parents=True)
    file = _write(deep / "progress.json", "{")
    console, shown = _console(width=40)

    read_json_or_warn(file, {}, console=console)

    assert str(file) in shown.getvalue()


def test_without_a_console_the_warning_goes_to_stderr(tmp_path, capsys):
    file = _write(tmp_path / "progress.json", "definitely not json")

    result = read_json_or_warn(file, {}, label="Your saved progress")

    err = capsys.readouterr().err
    assert result == {}
    assert "Your saved progress" in err
    assert "couldn't be read" in err


def test_square_brackets_in_the_error_are_shown_literally(tmp_path):
    """Error text must not be parsed as rich markup."""
    file = _write(tmp_path / "[red]odd.json", "{")
    console, shown = _console()

    read_json_or_warn(file, {}, console=console)

    assert "[red]odd.json" in shown.getvalue()


# --- layout checks (validate=) ----------------------------------------------


def test_wrong_root_type_warns_expected_format_and_uses_default(tmp_path):
    file = _write(tmp_path / "progress.json", "[]")
    console, shown = _console()

    result = read_json_or_warn(
        file,
        {"started_modules": []},
        console=console,
        label="Your saved progress",
        validate=validate_progress,
    )

    text = shown.getvalue()
    assert result == {"started_modules": []}
    assert "expected format" in text
    assert "couldn't be read" not in text
    assert str(file) in text


def test_repaired_fields_are_named_in_a_warning(tmp_path):
    file = _write(
        tmp_path / "progress.json", json.dumps({"started_modules": None, "completed_modules": ["01"]})
    )
    console, shown = _console()

    result = read_json_or_warn(file, {}, console=console, validate=validate_progress)

    assert result == {"started_modules": [], "completed_modules": ["01"]}
    assert "Reset: started_modules" in shown.getvalue()


def test_clean_file_with_validator_prints_nothing(tmp_path):
    file = _write(tmp_path / "progress.json", json.dumps({"completed_modules": ["01"]}))
    console, shown = _console()

    read_json_or_warn(file, {}, console=console, validate=validate_progress)

    assert shown.getvalue() == ""


@pytest.mark.parametrize("root", [[], "text", None, 7])
def test_progress_check_rejects_anything_but_an_object(root):
    assert validate_progress(root) is None
    assert validate_milestones(root) is None


@pytest.mark.parametrize("bad_value", [None, "01", 3, {"a": 1}])
def test_progress_lists_with_wrong_type_become_empty_lists(bad_value):
    data, repaired = validate_progress({"completed_modules": bad_value, "started_modules": ["01"]})

    assert data == {"completed_modules": [], "started_modules": ["01"]}
    assert repaired == ["completed_modules"]


def test_progress_check_does_not_add_absent_fields():
    data, repaired = validate_progress({"started_modules": ["01"]})

    assert data == {"started_modules": ["01"]}
    assert repaired == []


def test_milestone_check_repairs_each_kind_of_field():
    data, repaired = validate_milestones(
        {
            "completed_milestones": None,
            "unlocked_milestones": "01",
            "completion_dates": [],
            "unlock_dates": None,
            "achievements": ["ok"],
            "total_unlocked": "3",
        }
    )

    assert data == {
        "completed_milestones": [],
        "unlocked_milestones": [],
        "completion_dates": {},
        "unlock_dates": {},
        "achievements": ["ok"],
        "total_unlocked": 0,
    }
    assert set(repaired) == {
        "completed_milestones",
        "unlocked_milestones",
        "completion_dates",
        "unlock_dates",
        "total_unlocked",
    }


def test_milestone_check_keeps_valid_values():
    good = {"completed_milestones": ["a"], "unlock_dates": {"a": "d"}, "total_unlocked": 1}

    data, repaired = validate_milestones(dict(good))

    assert data == good
    assert repaired == []


# --- end to end through the real command ------------------------------------


def test_milestone_status_survives_a_list_in_progress_json(tmp_path):
    """#503: `tren milestone status` with `[]` in progress.json warns, no traceback."""
    project = tmp_path / "project"
    (project / "user_data").mkdir(parents=True)
    _write(project / "user_data" / "progress.json", "[]")
    env = {
        **os.environ,
        "PYTHONPATH": os.pathsep.join(filter(None, [str(CLI_ROOT), os.environ.get("PYTHONPATH")])),
    }

    run = subprocess.run(
        [sys.executable, "-m", "platforms.cli.main", "milestone", "status"],
        cwd=project,
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=60,
    )
    output = (run.stdout or "") + (run.stderr or "")

    assert "Traceback" not in output, output
    assert "expected format" in output, output
