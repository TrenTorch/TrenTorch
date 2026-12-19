"""#433: the companion server's /api/status and the TUI health tab must agree
with the rest of the CLI about what counts as a virtual environment.

They used to carry their own copies of the check, which ignored the legacy
``sys.real_prefix`` marker. Both now go through is_venv_active(); these tests
make sure a legacy-virtualenv interpreter is recognised there and that a plain
system interpreter is not.
"""

import asyncio
import sys

import pytest

from platforms.cli.core.config import CLIConfig
from platforms.cli.server.handler import TrenTorchRequestHandler


def _fake_interpreter(monkeypatch, *, legacy_virtualenv):
    monkeypatch.delenv("VIRTUAL_ENV", raising=False)
    monkeypatch.setattr(sys, "prefix", "/usr/base")
    monkeypatch.setattr(sys, "base_prefix", "/usr/base")
    if legacy_virtualenv:
        monkeypatch.setattr(sys, "real_prefix", "/usr/base", raising=False)
    else:
        monkeypatch.delattr(sys, "real_prefix", raising=False)


def _status_endpoint_in_venv_flag(project_root):
    """Run the real status handler without opening a socket; return its in_venv field."""
    handler = object.__new__(TrenTorchRequestHandler)
    handler.config = CLIConfig.from_project_root(project_root)
    handler._load_progress = lambda: {}
    handler._all_module_numbers = lambda: ("01",)
    payload = {}
    handler._send_json = lambda data, status=None: payload.update(data)
    handler._handle_get_status()
    return payload["in_venv"]


def _health_tab_text():
    """Open the TUI headlessly, refresh the health tab and return the summary it wrote."""
    pytest.importorskip("textual")
    from platforms.cli.tui.app import TrenTorchApp

    async def scenario():
        written = []
        app = TrenTorchApp(config=CLIConfig.from_project_root(), initial_module="01")
        async with app.run_test() as pilot:
            await pilot.pause()
            label = app.query_one("#health-summary-text")
            real_update = label.update

            def spy(content="", *args, **kwargs):
                written.append(str(content))
                return real_update(content, *args, **kwargs)

            label.update = spy
            app._update_health_tab()
        return written[-1]

    return asyncio.run(scenario())


@pytest.mark.parametrize("legacy_virtualenv, expected", [(True, True), (False, False)])
def test_status_endpoint_reports_venv_like_the_shared_check(
    monkeypatch, tmp_path, legacy_virtualenv, expected
):
    _fake_interpreter(monkeypatch, legacy_virtualenv=legacy_virtualenv)

    assert _status_endpoint_in_venv_flag(tmp_path) is expected


@pytest.mark.parametrize(
    "legacy_virtualenv, expected_text",
    [(True, "Active Virtualenv"), (False, "System Python")],
)
def test_health_tab_reports_venv_like_the_shared_check(monkeypatch, legacy_virtualenv, expected_text):
    _fake_interpreter(monkeypatch, legacy_virtualenv=legacy_virtualenv)

    assert expected_text in _health_tab_text()
