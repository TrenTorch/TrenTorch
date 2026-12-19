"""`complete_all_modules` runs modules in order and stops at the first one that
has no notebook (issue #501) or that fails.
"""

from io import StringIO

import pytest
from rich.console import Console

import platforms.cli.processes.module_workflow.workflow as workflow_module
from platforms.cli.core.config import CLIConfig
from platforms.cli.processes.module_workflow.workflow import ModuleWorkflowCommand

ALL_MODULES = {f"{n:02d}": f"{n:02d}_mod{n:02d}" for n in range(1, 21)}


class Runner:
    """A workflow command with fake notebooks and a stubbed per-module step."""

    def __init__(self, command):
        self.command = command
        self.attempted = []

    def add_notebooks(self, *numbers):
        for number in numbers:
            name = ALL_MODULES[number]
            folder = self.command.config.project_root / "data" / "modules" / name
            folder.mkdir(parents=True, exist_ok=True)
            (folder / f"{name.split('_', 1)[1]}.ipynb").write_text("{}", encoding="utf-8")

    def run(self, monkeypatch, fail_on=()):
        def fake_step(command, number, name, skip_tests, skip_export):
            self.attempted.append(number)
            if number in fail_on:
                return 1
            command.update_progress(number, name)
            return 0

        monkeypatch.setattr(ModuleWorkflowCommand, "_complete_module_quiet", fake_step)
        code = self.command.complete_all_modules(skip_tests=True, skip_export=True)
        return code, self.command.console.file.getvalue()

    @property
    def completed(self):
        return self.command.get_progress_data()["completed_modules"]


@pytest.fixture
def runner(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("TREN_DEV_VERIFY_SOLUTION", raising=False)
    monkeypatch.setattr(workflow_module, "get_module_mapping", lambda: dict(ALL_MODULES))
    command = ModuleWorkflowCommand(CLIConfig.from_project_root(tmp_path))
    command.console = Console(file=StringIO(), width=200, no_color=True)
    command.save_progress_data({"started_modules": [], "completed_modules": []})
    return Runner(command)


def test_no_notebooks_means_nothing_runs_and_exit_code_1(runner, monkeypatch):
    code, out = runner.run(monkeypatch)

    assert code == 1
    assert runner.attempted == []
    assert runner.completed == []
    assert "No modules to complete" in out
    assert "tren module start 01" in out
    assert "All modules completed" not in out


def test_a_gap_stops_the_run_and_names_the_modules_behind_it(runner, monkeypatch):
    runner.add_notebooks("01", "03")

    code, out = runner.run(monkeypatch)

    assert code == 0
    assert runner.attempted == ["01"]
    assert runner.completed == ["01"]
    assert "Stopped at module 02" in out
    assert "Not reached because of the gap: 03: 03_mod03" in out
    assert "tren module start 02" in out
    assert "All modules completed" not in out


def test_gap_in_the_middle_reports_progress_saved(runner, monkeypatch):
    runner.add_notebooks("01", "02", "04")

    code, out = runner.run(monkeypatch)

    assert code == 0
    assert runner.attempted == ["01", "02"]
    assert sorted(runner.completed) == ["01", "02"]
    assert "Stopped at module 03" in out
    assert "Not reached because of the gap: 04: 04_mod04" in out
    assert "Progress Saved" in out
    assert "Completed 2 of 20 modules" in out


def test_modules_after_the_gap_without_notebooks_are_counted(runner, monkeypatch):
    runner.add_notebooks("01", "03")

    _, out = runner.run(monkeypatch)

    # 02 is the gap, 03 has a notebook, and 04..20 (17 modules) have none.
    assert "Not started: 17 modules" in out


def test_failure_stops_the_run_and_later_modules_are_not_tried(runner, monkeypatch):
    runner.add_notebooks("01", "02", "03")

    code, out = runner.run(monkeypatch, fail_on={"02"})

    assert code == 1
    assert runner.attempted == ["01", "02"]
    assert runner.completed == ["01"]
    assert "Failed at module 02" in out
    assert "Passed: 1  Failed: 1  Skipped: 18" in out


def test_failure_on_the_first_module_is_a_failure_not_an_empty_run(runner, monkeypatch):
    runner.add_notebooks("01")

    code, out = runner.run(monkeypatch, fail_on={"01"})

    assert code == 1
    assert "Failed at module 01" in out
    assert "No modules to complete" not in out


def test_every_notebook_present_completes_all_twenty_in_order(runner, monkeypatch):
    runner.add_notebooks(*ALL_MODULES)

    code, out = runner.run(monkeypatch)

    assert code == 0
    assert runner.attempted == list(ALL_MODULES)
    assert len(runner.completed) == 20
    assert "All modules completed!" in out
    assert "Progress Saved" not in out
