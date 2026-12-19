import json
import os
import sys
from pathlib import Path

DEFAULT_VENV = ".venv"
CONFIG_FILE = "maintainer_use/.tinyrc"


def get_venv_bin_dir(venv_path: Path) -> Path:
    """Return the bin directory for a venv (Scripts/ on Windows, bin/ on Unix)."""
    if sys.platform == "win32" or os.name == "nt":
        return venv_path / "Scripts"
    return venv_path / "bin"


def is_venv_active() -> bool:
    """Say whether this process is running from inside a virtual environment.

    The one place the CLI asks this question; every other check calls it so
    they cannot disagree. Two things count as "yes":

    * ``sys.prefix`` differs from ``sys.base_prefix``. That is true for any
      ``venv`` interpreter, activated or started by its full path.
    * ``sys.real_prefix`` exists. Only old ``virtualenv`` releases (before
      20.0) set it, and they left ``sys.base_prefix`` alone.

    The ``VIRTUAL_ENV`` variable is ignored on purpose. It only says some
    shell once ran an activate script. It can be left over from another
    project or from a venv that was deleted, while the interpreter actually
    running is the system one (#433).

    Whether a ``.venv`` folder exists on disk is not answered here, because
    this looks at the current process only. ``CLIConfig.validate`` adds that
    extra check itself.
    """
    if hasattr(sys, "real_prefix"):
        return True
    return sys.prefix != sys.base_prefix


def get_venv_path() -> Path:
    """
    Fetch venv in case users have a custom path
    """
    # print(f"running this from {os.getcwd()}")  # Debug output - commented out for clean CLI
    if "VENV_PATH" in os.environ:
        return Path(os.environ["VENV_PATH"]).expanduser().resolve()

    if Path(CONFIG_FILE).exists():
        try:
            with open(CONFIG_FILE, encoding="utf-8") as f:
                cfg = json.load(f)
            return Path(cfg.get("venv_path", DEFAULT_VENV)).expanduser().resolve()
        except Exception:
            pass

    return Path(DEFAULT_VENV).resolve()
