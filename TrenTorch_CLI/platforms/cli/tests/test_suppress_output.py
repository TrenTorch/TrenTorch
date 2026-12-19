"""suppress_output(): silences stdout and stderr inside a block, then restores them."""

import sys

import pytest

from platforms.cli.commands.base import suppress_output


def test_prints_inside_the_block_are_discarded(capsys):
    with suppress_output():
        print("to stdout")
        print("to stderr", file=sys.stderr)
        sys.stdout.write("raw write")

    seen = capsys.readouterr()
    assert (seen.out, seen.err) == ("", "")


def test_output_before_and_after_the_block_is_untouched(capsys):
    print("before")
    with suppress_output():
        print("inside")
    print("after")

    assert capsys.readouterr().out == "before\nafter\n"


def test_streams_are_swapped_inside_and_restored_after():
    out_before, err_before = sys.stdout, sys.stderr

    with suppress_output():
        assert sys.stdout is not out_before
        assert sys.stderr is not err_before

    assert sys.stdout is out_before
    assert sys.stderr is err_before


def test_streams_are_restored_and_error_propagates_when_the_block_raises():
    out_before, err_before = sys.stdout, sys.stderr

    with pytest.raises(RuntimeError, match="boom"):
        with suppress_output():
            raise RuntimeError("boom")

    assert sys.stdout is out_before
    assert sys.stderr is err_before


def test_nested_use_restores_each_level():
    outer_out = sys.stdout

    with suppress_output():
        middle_out = sys.stdout
        with suppress_output():
            assert sys.stdout is not middle_out
        assert sys.stdout is middle_out

    assert sys.stdout is outer_out


def test_failure_to_open_the_null_device_changes_nothing(monkeypatch):
    out_before, err_before = sys.stdout, sys.stderr

    def refuse(*_args, **_kwargs):
        raise OSError("no null device")

    monkeypatch.setattr("builtins.open", refuse)

    with pytest.raises(OSError, match="no null device"):
        with suppress_output():
            pass

    assert sys.stdout is out_before
    assert sys.stderr is err_before
