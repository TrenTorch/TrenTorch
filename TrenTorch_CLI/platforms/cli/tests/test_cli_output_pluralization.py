"""pluralize(): singular for exactly one, "s" for every other count (zero included)."""

import pytest

from platforms.cli.core.text import pluralize

WORDS = ["day", "hour", "minute", "module", "change"]


@pytest.mark.parametrize("word", WORDS)
def test_exactly_one_stays_singular(word):
    assert pluralize(word, 1) == word


@pytest.mark.parametrize("word", WORDS)
@pytest.mark.parametrize("count", [0, 2, 3, 11, 100])
def test_any_other_count_adds_s(word, count):
    assert pluralize(word, count) == f"{word}s"


def test_negative_counts_are_plural():
    assert pluralize("day", -1) == "days"


def test_it_is_importable_from_the_core_package():
    from platforms.cli.core import pluralize as exported

    assert exported is pluralize
