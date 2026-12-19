"""`tren system update` must clone the branch named in UpdateCommand.BRANCH (#661)."""

import subprocess

import pytest

from platforms.cli.cli_platform.system import update as update_module
from platforms.cli.cli_platform.system.update import UpdateCommand
from platforms.cli.core.config import CLIConfig


@pytest.fixture
def git_calls(monkeypatch):
    """Record every subprocess call; make the first one (the clone) fail so the update stops."""
    recorded = []

    def fake_run(args, **kwargs):
        recorded.append(list(args))
        return subprocess.CompletedProcess(args, 1, "", "stop after clone")

    monkeypatch.setattr(update_module.subprocess, "run", fake_run)
    return recorded


def test_update_clones_the_configured_branch(tmp_path, git_calls):
    command = UpdateCommand(CLIConfig.from_project_root(tmp_path))

    assert command._run_update(UpdateCommand.BRANCH) is False

    clone = git_calls[0]
    assert clone[:2] == ["git", "clone"]
    assert clone[clone.index("--branch") + 1] == UpdateCommand.BRANCH
    assert UpdateCommand.REPO_URL in clone


def test_branch_name_passed_in_is_the_one_cloned(tmp_path, git_calls):
    command = UpdateCommand(CLIConfig.from_project_root(tmp_path))

    command._run_update("some-other-branch")

    clone = git_calls[0]
    assert clone[clone.index("--branch") + 1] == "some-other-branch"


@pytest.mark.slow
def test_configured_branch_exists_on_the_remote():
    """Needs network: guards against renaming the branch on GitHub without updating BRANCH."""
    probe = subprocess.run(
        ["git", "ls-remote", "--exit-code", "--heads", UpdateCommand.REPO_URL, UpdateCommand.BRANCH],
        capture_output=True,
        text=True,
        timeout=30,
    )

    assert probe.returncode == 0, f"{UpdateCommand.BRANCH!r} is not a branch of {UpdateCommand.REPO_URL}"
