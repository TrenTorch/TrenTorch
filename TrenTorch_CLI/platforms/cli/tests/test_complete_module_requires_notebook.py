"""`complete_module` needs the student's notebook, even when --skip-tests / --skip-export are used."""

from io import StringIO

import pytest
from rich.console import Console

import platforms.cli.processes.module_workflow.workflow as workflow_module
from platforms.cli.core.config import CLIConfig
from platforms.cli.processes.module_workflow.workflow import ModuleWorkflowCommand

NOT_STARTED = "not started yet"


@pytest.fixture
def command(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("TREN_DEV_VERIFY_SOLUTION", raising=False)
    monkeypatch.setattr(workflow_module, "get_module_mapping", lambda: {"01": "01_tensor"})
    result = ModuleWorkflowCommand(CLIConfig.from_project_root(tmp_path))
    result.console = Console(file=StringIO(), width=200, no_color=True)
    return result


def _printed(command):
    return command.console.file.getvalue()


@pytest.mark.parametrize(
    "skip_tests, skip_export",
    [(False, False), (True, False), (False, True), (True, True)],
)
def test_missing_notebook_blocks_completion_whatever_is_skipped(command, skip_tests, skip_export):
    code = command.complete_module("01", skip_tests=skip_tests, skip_export=skip_export)

    assert code == 1
    assert NOT_STARTED in _printed(command)
    assert "tren module start 01" in _printed(command)
    assert not command.is_module_completed("01")


def test_notebook_check_looks_for_the_short_name_inside_the_module_folder(command, tmp_path):
    wrong_place = tmp_path / "data" / "modules" / "01_tensor"
    wrong_place.mkdir(parents=True)
    (wrong_place / "01_tensor.ipynb").write_text("{}", encoding="utf-8")  # long name: not what is expected

    assert command._student_notebook_exists("01_tensor") is False

    (wrong_place / "tensor.ipynb").write_text("{}", encoding="utf-8")

    assert command._student_notebook_exists("01_tensor") is True


def test_maintainer_verification_mode_does_not_need_a_student_notebook(command, monkeypatch):
    monkeypatch.setenv("TREN_DEV_VERIFY_SOLUTION", "1")
    monkeypatch.setattr(command, "_student_notebook_exists", lambda _name: pytest.fail("must not be asked"))

    command.complete_module("01", skip_tests=True, skip_export=True)

    assert NOT_STARTED not in _printed(command)
