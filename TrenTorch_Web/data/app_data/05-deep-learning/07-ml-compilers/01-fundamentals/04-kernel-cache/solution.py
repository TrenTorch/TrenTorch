import hashlib
import json


class KernelCache:
    """Stores compiled kernels under a key built from the source and the options."""

    def __init__(self):
        self._store = {}
        self.hits = 0
        self.misses = 0

    def key(self, source, options):
        text = source + "\0" + json.dumps(options, sort_keys=True)
        return hashlib.sha256(text.encode()).hexdigest()

    def get_or_compile(self, source, options, compile_fn):
        k = self.key(source, options)
        if k in self._store:
            self.hits += 1
            return self._store[k]
        self.misses += 1
        kernel = compile_fn(source, options)
        self._store[k] = kernel
        return kernel
