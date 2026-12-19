"""Windows console handling in the root conftest.py.

Two behaviours are covered:
  * _configure_windows_streams switches stdout/stderr to UTF-8, only on Windows.
  * TrenTorchTestReporter.print_summary prints an ASCII-only divider and takes
    its counts from pytest's terminal reporter when that has any.
"""

import io
import os

import pytest
from rich.console import Console

import conftest
from conftest import TrenTorchTestReporter, _configure_windows_streams, pytest_terminal_summary


class _Stream:
    """Minimal stand-in for a text stream; records reconfigure() calls."""

    def __init__(self):
        self.calls = []

    def reconfigure(self, **kwargs):
        self.calls.append(kwargs)


def _reporter_with_buffer():
    reporter = TrenTorchTestReporter()
    buffer = io.StringIO()
    reporter.console = Console(file=buffer, width=100, force_terminal=False, color_system=None)
    reporter.use_rich = True
    return reporter, buffer


class _FakeTerminalReporter:
    def __init__(self, **kinds):
        self.stats = {name: [object()] * count for name, count in kinds.items()}


@pytest.fixture
def clean_encoding_env(monkeypatch):
    monkeypatch.delenv("PYTHONIOENCODING", raising=False)


@pytest.mark.parametrize(
    "platform, os_name",
    [("win32", "posix"), ("linux", "nt"), ("win32", "nt")],
)
def test_streams_are_reconfigured_when_either_signal_says_windows(platform, os_name, clean_encoding_env):
    out, err = _Stream(), _Stream()

    assert _configure_windows_streams(platform=platform, os_name=os_name, stdout=out, stderr=err) is True

    assert out.calls == [{"encoding": "utf-8", "errors": "replace"}]
    assert err.calls == [{"encoding": "utf-8", "errors": "replace"}]
    assert os.environ["PYTHONIOENCODING"] == "utf-8"


def test_existing_pythonioencoding_is_respected(monkeypatch):
    monkeypatch.setenv("PYTHONIOENCODING", "latin-1")

    _configure_windows_streams(platform="win32", os_name="nt", stdout=_Stream(), stderr=_Stream())

    assert os.environ["PYTHONIOENCODING"] == "latin-1"


def test_nothing_is_touched_off_windows(clean_encoding_env):
    out, err = _Stream(), _Stream()

    assert _configure_windows_streams(platform="linux", os_name="posix", stdout=out, stderr=err) is False

    assert out.calls == [] and err.calls == []
    assert "PYTHONIOENCODING" not in os.environ


def test_stream_without_reconfigure_is_skipped_but_the_other_still_done(clean_encoding_env):
    plain = io.StringIO()  # has no reconfigure()
    good = _Stream()

    assert _configure_windows_streams(platform="win32", os_name="nt", stdout=plain, stderr=good) is True

    assert len(good.calls) == 1


def test_closed_stream_does_not_stop_the_other_one(clean_encoding_env):
    class _Closed:
        def reconfigure(self, **kwargs):
            raise ValueError("I/O operation on closed file")

    good = _Stream()

    assert _configure_windows_streams(platform="win32", os_name="nt", stdout=_Closed(), stderr=good) is True

    assert len(good.calls) == 1


def test_unexpected_reconfigure_errors_are_not_hidden(clean_encoding_env):
    class _Broken:
        def reconfigure(self, **kwargs):
            raise RuntimeError("boom")

    with pytest.raises(RuntimeError, match="boom"):
        _configure_windows_streams(platform="win32", os_name="nt", stdout=_Broken(), stderr=_Stream())


def test_summary_divider_is_plain_ascii():
    reporter, buffer = _reporter_with_buffer()

    reporter.print_summary()

    text = buffer.getvalue()
    assert "=" * 50 in text
    assert text.isascii()
    assert "━" not in text


def test_summary_uses_pytest_counts_when_present():
    reporter, buffer = _reporter_with_buffer()

    reporter.print_summary(_FakeTerminalReporter(passed=3, failed=1, skipped=2))

    text = buffer.getvalue()
    assert "1 FAILED" in text
    assert "3 passed" in text
    assert "2 skipped" in text
    assert "6 total" in text


def test_summary_keeps_own_counts_when_pytest_reports_none():
    reporter, buffer = _reporter_with_buffer()
    reporter.passed, reporter.failed, reporter.skipped = 4, 0, 1

    reporter.print_summary(_FakeTerminalReporter())

    text = buffer.getvalue()
    assert "ALL PASSED" in text
    assert "5 total" in text


def test_summary_is_silent_without_rich():
    reporter, buffer = _reporter_with_buffer()
    reporter.use_rich = False

    reporter.print_summary(_FakeTerminalReporter(passed=1))

    assert buffer.getvalue() == ""


class _Config:
    def __init__(self, enabled):
        self._enabled = enabled

    def getoption(self, name, default=None):
        assert name == "--trentorch"
        return self._enabled if self._enabled is not None else default


def test_terminal_summary_hook_passes_the_pytest_reporter_through(monkeypatch):
    seen = []
    monkeypatch.setattr(conftest._reporter, "print_summary", lambda tr=None: seen.append(tr))
    marker = object()

    pytest_terminal_summary(marker, 0, _Config(True))

    assert seen == [marker]


def test_terminal_summary_hook_does_nothing_without_the_flag(monkeypatch):
    seen = []
    monkeypatch.setattr(conftest._reporter, "print_summary", lambda tr=None: seen.append(tr))

    pytest_terminal_summary(object(), 0, _Config(False))

    assert seen == []
