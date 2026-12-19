"""trentorch.__version__: where it comes from and which pyproject.toml it trusts."""

import tomllib
from pathlib import Path

import pytest
import trentorch

PYPROJECT = Path(__file__).parents[3] / "pyproject.toml"


def _write(folder, name, version, extra=""):
    file = folder / "pyproject.toml"
    file.write_text(f'{extra}[project]\nname = "{name}"\nversion = "{version}"\n', encoding="utf-8")
    return file


def test_version_agrees_with_the_projects_own_pyproject():
    expected = tomllib.loads(PYPROJECT.read_text(encoding="utf-8"))["project"]["version"]

    assert trentorch.__version__ == expected


def test_installed_package_metadata_takes_priority(monkeypatch):
    monkeypatch.setattr(trentorch._metadata, "version", lambda _name: "2.3.4")

    assert trentorch._get_version() == "2.3.4"


def test_pyproject_of_another_project_is_not_used(tmp_path):
    assert trentorch._read_project_version(_write(tmp_path, "unrelated-project", "9.9.9")) is None


def test_version_must_be_in_the_project_table(tmp_path):
    file = _write(tmp_path, "trentorch", "1.2.3", extra='[tool.other]\nversion = "9.9.9"\n\n')

    assert trentorch._read_project_version(file) == "1.2.3"


@pytest.mark.parametrize(
    "content",
    [
        "",  # nothing in it
        "[project]\nname = 'trentorch'\n",  # no version
        "[project]\nname = 'trentorch'\nversion = 3\n",  # version is not text
        "[project\nname = ",  # not valid TOML
    ],
    ids=["empty", "no-version", "non-text-version", "invalid-toml"],
)
def test_unusable_pyproject_gives_none(tmp_path, content):
    file = tmp_path / "pyproject.toml"
    file.write_text(content, encoding="utf-8")

    assert trentorch._read_project_version(file) is None


def test_missing_or_undecodable_pyproject_gives_none(tmp_path):
    binary = tmp_path / "pyproject.toml"
    binary.write_bytes(b"\xff\xfe\x00bad")

    assert trentorch._read_project_version(tmp_path / "absent.toml") is None
    assert trentorch._read_project_version(binary) is None


def test_source_checkout_search_skips_a_nearer_unrelated_pyproject(tmp_path, monkeypatch):
    """Walking up from site-packages meets a foreign pyproject first; keep going."""
    init_file = tmp_path / "venv" / "lib" / "site-packages" / "trentorch" / "__init__.py"
    init_file.parent.mkdir(parents=True)
    init_file.write_text("", encoding="utf-8")
    _write(init_file.parents[3], "unrelated-project", "9.9.9")
    _write(tmp_path, "trentorch", "1.2.3")

    def not_installed(name):
        raise trentorch._metadata.PackageNotFoundError(name)

    monkeypatch.setattr(trentorch, "__file__", str(init_file))
    monkeypatch.setattr(trentorch._metadata, "version", not_installed)

    assert trentorch._get_version() == "1.2.3"


def test_fallback_when_nothing_is_found(tmp_path, monkeypatch):
    init_file = tmp_path / "trentorch" / "__init__.py"
    init_file.parent.mkdir()
    init_file.write_text("", encoding="utf-8")

    def not_installed(name):
        raise trentorch._metadata.PackageNotFoundError(name)

    monkeypatch.setattr(trentorch, "__file__", str(init_file))
    monkeypatch.setattr(trentorch._metadata, "version", not_installed)
    monkeypatch.setattr(trentorch, "_read_project_version", lambda _path: None)

    assert trentorch._get_version() == "0.1.0"
