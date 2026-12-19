"""Small helpers for wording CLI output."""


def pluralize(word: str, count: int) -> str:
    """Give ``word`` as written for one thing, or with an "s" for any other count.

    Pass the singular form. Only the plain "add s" plural is supported, which is
    enough for every noun the CLI counts (day, hour, minute, module, change).
    Words with irregular plurals need handling of their own.

        >>> f"{1} {pluralize('module', 1)}"
        '1 module'
        >>> f"{0} {pluralize('module', 0)}"
        '0 modules'
    """
    return word + ("" if count == 1 else "s")
