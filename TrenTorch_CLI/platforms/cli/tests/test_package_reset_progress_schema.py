"""
`tren package reset all` / `reset progress` must write a progress.json that
passes validate_progress. They used to write "completion_dates": {} (the
milestones.json shape), so the next command warned that saved progress had
unexpected values and repaired completion_dates.
"""

import json
from argparse import Namespace

import pytest

from platforms.cli.cli_platform.package.reset import ResetCommand
from platforms.cli.core.config import CLIConfig
from platforms.cli.core.state_schema import validate_milestones, validate_progress


@pytest.mark.parametrize("method", ["_reset_all", "_reset_progress"])
def test_reset_writes_a_valid_progress_file(tmp_path, monkeypatch, method):
    monkeypatch.chdir(tmp_path)
    cmd = ResetCommand(CLIConfig.from_project_root(tmp_path))

    assert getattr(cmd, method)(Namespace(force=True, backup=False)) == 0

    progress = json.loads((tmp_path / "user_data" / "progress.json").read_text(encoding="utf-8"))
    assert progress["completion_dates"] == []
    assert validate_progress(progress) == (progress, [])


def test_reset_all_keeps_milestone_completion_dates_a_dict(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    cmd = ResetCommand(CLIConfig.from_project_root(tmp_path))

    assert cmd._reset_all(Namespace(force=True, backup=False)) == 0

    milestones = json.loads((tmp_path / "user_data" / "milestones.json").read_text(encoding="utf-8"))
    assert milestones["completion_dates"] == {}
    assert validate_milestones(milestones) == (milestones, [])
