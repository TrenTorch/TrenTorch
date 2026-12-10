"""
Module progress must never read over 100%. completed_modules can hold
legacy forms (1, "01_tensor"), duplicates of the same module in different
forms, and modules that no longer exist; `tren module status` used to count
them all with len() and could show "22/20 modules (110%)".
"""

from io import StringIO

from rich.console import Console

import platforms.cli.processes.module_workflow.workflow as workflow_module
from platforms.cli.core.config import CLIConfig
from platforms.cli.processes.module_workflow.workflow import (
    ModuleWorkflowCommand,
    count_completed_modules,
)

MAPPING = {f"{n:02d}": f"{n:02d}_mod" for n in range(1, 21)}


def test_count_normalizes_and_ignores_unknown_entries():
    completed = [f"{n:02d}" for n in range(1, 21)] + ["21", "1", 2, "03_mod", "junk", None]
    assert count_completed_modules(completed, MAPPING) == 20


def test_count_accepts_legacy_forms():
    assert count_completed_modules([1, "02_mod", "03"], MAPPING) == 3


def test_count_empty():
    assert count_completed_modules([], MAPPING) == 0


def test_status_never_shows_more_than_100_percent(tmp_path, monkeypatch):
    monkeypatch.setattr(workflow_module, "get_module_mapping", lambda: MAPPING.copy())
    workflow = ModuleWorkflowCommand(CLIConfig.from_project_root(tmp_path))
    output = StringIO()
    workflow.console = Console(file=output, width=200, no_color=True)
    workflow.save_progress_data({"completed_modules": [f"{n:02d}" for n in range(1, 21)] + ["21", "1"]})

    workflow.show_status()

    text = output.getvalue()
    assert "20/20 modules (100%)" in text
    assert "22/20" not in text and "110%" not in text
