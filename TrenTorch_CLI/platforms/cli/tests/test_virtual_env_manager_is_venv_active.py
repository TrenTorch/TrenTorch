"""is_venv_active(): the single yes/no answer all venv checks in the CLI share.

Inputs are the interpreter's own markers (sys.prefix vs sys.base_prefix, and
the legacy sys.real_prefix). The VIRTUAL_ENV variable must never change the
answer by itself; see #433.
"""

import itertools
import sys

import pytest

from platforms.cli.core.virtual_env_manager import is_venv_active


@pytest.fixture
def interpreter(monkeypatch):
    """Return a function that fakes the interpreter markers."""

    def configure(*, prefix_differs=False, legacy_real_prefix=False, virtual_env_var=False):
        if virtual_env_var:
            monkeypatch.setenv("VIRTUAL_ENV", "/somewhere/else/.venv")
        else:
            monkeypatch.delenv("VIRTUAL_ENV", raising=False)
        monkeypatch.setattr(sys, "base_prefix", "/usr/base")
        monkeypatch.setattr(sys, "prefix", "/usr/venv" if prefix_differs else "/usr/base")
        if legacy_real_prefix:
            monkeypatch.setattr(sys, "real_prefix", "/usr/base", raising=False)
        else:
            monkeypatch.delattr(sys, "real_prefix", raising=False)

    return configure


@pytest.mark.parametrize(
    "prefix_differs, legacy_real_prefix, virtual_env_var",
    list(itertools.product([False, True], repeat=3)),
)
def test_answer_depends_only_on_the_two_interpreter_markers(
    interpreter, prefix_differs, legacy_real_prefix, virtual_env_var
):
    interpreter(
        prefix_differs=prefix_differs,
        legacy_real_prefix=legacy_real_prefix,
        virtual_env_var=virtual_env_var,
    )

    assert is_venv_active() is (prefix_differs or legacy_real_prefix)


def test_leftover_virtual_env_variable_on_system_python_is_not_a_venv(interpreter):
    interpreter(virtual_env_var=True)

    assert is_venv_active() is False


def test_a_venv_folder_in_the_working_directory_is_not_enough(interpreter, tmp_path, monkeypatch):
    (tmp_path / ".venv").mkdir()
    monkeypatch.chdir(tmp_path)
    interpreter()

    assert is_venv_active() is False
