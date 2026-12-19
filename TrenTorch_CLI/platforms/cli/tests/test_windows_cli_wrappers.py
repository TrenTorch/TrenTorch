"""The Windows launchers for the tren CLI (tren.cmd and tren.ps1).

Presence checks run everywhere. The tests that actually start cmd.exe or
PowerShell only run on Windows. They check that arguments get through and that
the CLI's exit code comes back out of the wrapper.
"""

import subprocess
import sys
from pathlib import Path

import pytest

CLI_ROOT = Path(__file__).resolve().parents[3]  # .../TrenTorch_CLI
REPO_ROOT = CLI_ROOT.parent
LAUNCHER_NAMES = ("tren", "tren.cmd", "tren.ps1")

on_windows = pytest.mark.skipif(sys.platform != "win32", reason="needs cmd.exe / PowerShell")

POWERSHELL = ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File"]


def _run(command, timeout=60):
    return subprocess.run(command, capture_output=True, text=True, timeout=timeout, cwd=REPO_ROOT)


@pytest.mark.parametrize("folder", [CLI_ROOT / "bin", REPO_ROOT / "bin"], ids=["cli-bin", "repo-bin"])
@pytest.mark.parametrize("name", LAUNCHER_NAMES)
def test_launcher_file_is_present(folder, name):
    assert (folder / name).is_file(), f"missing {folder / name}"


def test_cmd_launcher_forwards_arguments_and_exit_code_to_the_python_script():
    """Static check that works on any OS: the .cmd file must pass %* on and exit with ERRORLEVEL."""
    text = (CLI_ROOT / "bin" / "tren.cmd").read_text()

    assert '"%HERE%tren" %*' in text
    assert "exit /b %ERRORLEVEL%" in text


def test_powershell_launchers_splat_arguments_and_return_exit_code():
    cli = (CLI_ROOT / "bin" / "tren.ps1").read_text()
    forwarder = (REPO_ROOT / "bin" / "tren.ps1").read_text()

    for text in (cli, forwarder):
        assert "@args" in text
        assert "exit $LASTEXITCODE" in text
    assert "TrenTorch_CLI" in forwarder


@on_windows
@pytest.mark.parametrize("flag, expected", [("--help", "Available Commands"), ("--version", "")])
def test_cmd_launcher_runs_cli(flag, expected):
    result = _run(["cmd", "/c", str(CLI_ROOT / "bin" / "tren.cmd"), flag])

    assert result.returncode == 0, result.stderr
    assert expected in result.stdout


@on_windows
def test_cmd_launcher_returns_nonzero_for_unknown_command():
    result = _run(["cmd", "/c", str(CLI_ROOT / "bin" / "tren.cmd"), "no_such_command_for_test"])

    assert result.returncode != 0


@on_windows
@pytest.mark.parametrize(
    "script", [CLI_ROOT / "bin" / "tren.ps1", REPO_ROOT / "bin" / "tren.ps1"], ids=["cli", "repo"]
)
def test_powershell_launcher_runs_cli(script):
    result = _run([*POWERSHELL, str(script), "--help"])

    assert result.returncode == 0, result.stderr
    assert "Available Commands" in result.stdout


@on_windows
@pytest.mark.parametrize(
    "script", [CLI_ROOT / "bin" / "tren.ps1", REPO_ROOT / "bin" / "tren.ps1"], ids=["cli", "repo"]
)
def test_powershell_launcher_returns_nonzero_for_unknown_command(script):
    result = _run([*POWERSHELL, str(script), "no_such_command_for_test"])

    assert result.returncode != 0
