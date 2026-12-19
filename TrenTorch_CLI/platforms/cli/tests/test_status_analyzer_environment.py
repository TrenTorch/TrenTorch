"""TrenTorchStatusAnalyzer.check_environment(): the virtual-env part.

The analyzer asks is_venv_active() (#433), so the result must follow the
interpreter's markers and ignore a stray VIRTUAL_ENV variable. The markers are
faked for every case, so the outcome never depends on how pytest itself was
started (inherited VIRTUAL_ENV, CI, etc.).
"""

import sys

import pytest

from platforms.cli.core.status_analyzer import TrenTorchStatusAnalyzer

ISSUE_TEXT = "Virtual environment not activated"


def _check(monkeypatch, repo, *, prefix_differs=False, legacy_real_prefix=False, virtual_env_var=False):
    if virtual_env_var:
        monkeypatch.setenv("VIRTUAL_ENV", "/old/project/.venv")
    else:
        monkeypatch.delenv("VIRTUAL_ENV", raising=False)
    monkeypatch.setattr(sys, "base_prefix", "/opt/python")
    monkeypatch.setattr(sys, "prefix", "/opt/venv" if prefix_differs else "/opt/python")
    if legacy_real_prefix:
        monkeypatch.setattr(sys, "real_prefix", "/opt/python", raising=False)
    else:
        monkeypatch.delattr(sys, "real_prefix", raising=False)
    return TrenTorchStatusAnalyzer(repo_path=repo).check_environment()


@pytest.mark.parametrize(
    "markers, expected",
    [
        ({}, False),
        ({"virtual_env_var": True}, False),
        ({"prefix_differs": True}, True),
        ({"legacy_real_prefix": True}, True),
        ({"prefix_differs": True, "virtual_env_var": True}, True),
    ],
    ids=["system", "stale-env-var", "venv-prefix", "legacy-virtualenv", "activated-venv"],
)
def test_virtual_env_active_follows_interpreter_markers(monkeypatch, tmp_path, markers, expected):
    env = _check(monkeypatch, tmp_path, **markers)

    assert env["virtual_env_active"] is expected


def test_issue_is_listed_when_no_venv(monkeypatch, tmp_path):
    env = _check(monkeypatch, tmp_path)

    assert ISSUE_TEXT in env["issues"]


def test_no_issue_is_listed_inside_a_venv(monkeypatch, tmp_path):
    env = _check(monkeypatch, tmp_path, prefix_differs=True)

    assert ISSUE_TEXT not in env["issues"]
