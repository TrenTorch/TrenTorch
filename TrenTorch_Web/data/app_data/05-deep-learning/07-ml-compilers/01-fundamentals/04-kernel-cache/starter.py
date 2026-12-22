import hashlib
import json


class KernelCache:
    """Stores compiled kernels under a key built from the source and the options."""

    def __init__(self):
        # TODO: an empty store, plus hits = 0 and misses = 0
        pass

    def key(self, source: str, options: dict) -> str:
        """sha256 of source + "\\0" + json.dumps(options, sort_keys=True), as hex."""
        # TODO
        pass

    def get_or_compile(self, source: str, options: dict, compile_fn):
        """Return the cached kernel, or call compile_fn(source, options) once and cache it."""
        # TODO
        pass
