"""Guard: no question may ship a placeholder that accepts any answer.

Two placeholder shapes have shipped:

  1. The reference solution is only `return True` (the starter is
     `def solve() -> bool`). Its tests cannot fail, so Submit passes for any
     code, including an empty `return True`.
  2. The tests are a single `test_placeholder` that is just `assert True`, and the
     solution is `pass`. Nothing is checked at all.

This file is collected like every question's tests.py (see pytest.ini). It fails
when any question has one of these shapes.
"""

import re
from pathlib import Path

DATA = Path(__file__).resolve().parent


def _is_return_true(solution: Path) -> bool:
    text = re.sub(r"\"\"\"[\s\S]*?\"\"\"", "", solution.read_text())
    lines = [ln.strip() for ln in text.splitlines() if ln.strip() and not ln.strip().startswith("#")]
    return len(lines) == 2 and lines[0].startswith("def solve(") and lines[1] == "return True"


def _folders():
    for tests in DATA.rglob("tests.py"):
        if tests.parent != DATA and (tests.parent / "solution.py").exists():
            yield tests.parent


def _return_true_questions() -> set[str]:
    return {f.relative_to(DATA).as_posix() for f in _folders() if _is_return_true(f / "solution.py")}


def _assert_true_questions() -> set[str]:
    return {f.relative_to(DATA).as_posix() for f in _folders() if "def test_placeholder" in (f / "tests.py").read_text()}


def test_no_solution_is_only_return_true():
    found = sorted(_return_true_questions())
    assert not found, f"these questions have a placeholder solution (`return True`): {found}"


def test_no_placeholder_tests():
    found = sorted(_assert_true_questions())
    assert not found, f"these questions have a placeholder test (`assert True`): {found}"
