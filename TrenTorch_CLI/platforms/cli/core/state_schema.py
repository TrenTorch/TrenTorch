"""Layout checks for the CLI's JSON state files.

``read_json_or_warn`` copes with files that fail to parse. These functions
cover files that parse fine but have the wrong layout: a list at the top
instead of an object, ``null`` or a string where a list belongs. Left alone,
such values crash callers (AttributeError/TypeError) or quietly behave wrongly,
for example a substring test on a string instead of a membership test on a
list.

Each function takes the parsed value and returns ``(data, repaired_fields)``
with bad fields reset to empty values, or ``None`` when the top level is not an
object at all. ``read_json_or_warn`` treats ``None`` like an unreadable file.
Fields that are absent are left absent: callers already default them, and
adding them here would change the user's file on the next save.
"""

_PROGRESS_LISTS = ("started_modules", "completed_modules", "completion_dates")

_MILESTONE_LISTS = ("completed_milestones", "unlocked_milestones", "achievements")
_MILESTONE_MAPS = ("completion_dates", "unlock_dates")


def _reset_wrong_types(data: dict, names, expected_type, empty_factory) -> list[str]:
    """Replace each present field of the wrong type; return the names replaced."""
    replaced = []
    for name in names:
        if name in data and not isinstance(data[name], expected_type):
            data[name] = empty_factory()
            replaced.append(name)
    return replaced


def validate_progress(data):
    """Check the layout of progress.json (see module docstring)."""
    if not isinstance(data, dict):
        return None
    return data, _reset_wrong_types(data, _PROGRESS_LISTS, list, list)


def validate_milestones(data):
    """Check the layout of milestones.json (see module docstring)."""
    if not isinstance(data, dict):
        return None
    repaired = _reset_wrong_types(data, _MILESTONE_LISTS, list, list)
    repaired += _reset_wrong_types(data, _MILESTONE_MAPS, dict, dict)
    if "total_unlocked" in data and not isinstance(data["total_unlocked"], int):
        data["total_unlocked"] = 0
        repaired.append("total_unlocked")
    return data, repaired
