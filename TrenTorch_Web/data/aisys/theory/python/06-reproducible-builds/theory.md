# Reproducible Builds

The same code, packages, data and image should rebuild to the same result on a laptop, in CI and in production. Three habits make that work: pin exact versions, check bytes with hashes, and name every input by its content. This chapter applies them to packages, datasets and Docker images.

## Pin what you install

A requirement such as `pandas>=2.0` allows any release from 2.0 up. Install it today and next month and you may get two different environments. A pin fixes one release with `==`:

```text
numpy==1.26.4        # pinned: one release
pandas>=2.0          # a range: not reproducible
requests             # no constraint: anything
scipy==1.*           # uses ==, but still matches many releases
```

A checker must read past the noise in a real requirements file: blank lines, comments, option lines such as `--require-hashes`, line continuations ending in `\`, and environment markers after `;`. A requirement is pinned when it names an exact version with `==`, or a specific file by URL or path.

Version strings must be compared by number, not text. The string `"1.10"` sorts before `"1.9"`, so `"1.10" > "1.9"` is `False`. As tuples of integers, `(1, 10) > (1, 9)` is `True`. Also treat `1.2` and `1.2.0` as the same version.

_Practice:_ [Find Unpinned Requirements](problem:python-find-unpinned-requirements)

## Verify the bytes with hashes

A pin says which release you want. It does not prove the downloaded file is that release. A compromised mirror could serve different bytes under the same version. A **hash** closes that gap. The lock file stores the expected SHA-256 digest of each file, and the installer refuses anything that does not match:

```python
import hashlib

digest = hashlib.sha256(b"hello").hexdigest()
print(digest)     # 2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824
```

A requirement may list several acceptable hashes, for example one wheel per platform. A download passes if it matches any of them.

pip's hash-checking mode is **all or nothing**. Once any requirement has a hash, every requirement must be pinned and must carry a hash, including indirect dependencies. If one package slips through without a hash, an attacker would target exactly that package. So a validator first asks whether the mode is on, then applies the rules to every entry.

_Practice:_ [Verify an Artifact Against Allowed Hashes](problem:python-verify-artifact-hash)

_Practice:_ [The All-or-Nothing Hash-Checking Gate](problem:python-hash-checking-mode-gate)

## Lockfiles and syncing

A project keeps two files. The manifest records what you asked for, usually ranges such as `pandas>=2.0`. The lockfile records the exact version chosen for each package. A new release on the index does not make the lockfile stale. It becomes stale only when the manifest no longer allows the locked version. CI usually installs with a locked flag, so a mismatch is an error.

A staleness check compares each declared minimum with the locked version:

```python
def is_stale(declared, locked):
    def key(v):
        return tuple(int(part) for part in v.split("."))
    return sorted(name for name, minimum in declared.items()
                  if key(locked[name]) < key(minimum))

print(is_stale({"pandas": "2.0", "numpy": "1.9"},
               {"pandas": "2.1", "numpy": "1.10"}))   # []
print(is_stale({"numpy": "1.10"}, {"numpy": "1.9"}))   # ['numpy']
```

Sync is a separate step. An exact sync removes packages that are not in the lockfile. An inexact sync leaves extra packages alone. A package is missing or at the wrong version, and both need a fix. Computing the plan as plain data, then acting on it, keeps the logic testable and lets a tool print a dry run.

_Practice:_ [Is the Lockfile Stale?](problem:python-lockfile-staleness)

_Practice:_ [Plan a Lockfile Sync](problem:python-lock-sync-plan)

## Hash data in chunks

A dataset of several gigabytes does not belong in Git. Data tools store the data in a **content-addressed cache**, where the file's name is its hash. Two properties follow. Identical content is stored once, and content cannot change under a name.

Large files are hashed in pieces. `hashlib` objects accept repeated `update` calls, and the final digest matches hashing everything at once:

```python
import hashlib

h = hashlib.sha256()
h.update(b"hel")
h.update(b"lo")
print(h.hexdigest() == hashlib.sha256(b"hello").hexdigest())   # True
```

The cache spreads entries across folders by their first two hex characters. The digest `2cf24dba...` is stored at `2c/f24dba...`. No single folder then holds millions of files.

_Practice:_ [Content Hashes & Cache Paths](problem:python-content-hash-and-cache-path)

## Manifests and content-addressed storage

A dataset is a directory, so it needs one identifier for the whole tree. Build a **manifest**: a list of `path` and file hash, sorted by path, and then hash the manifest text. Sorting makes the result canonical. The same files give the same digest in any order.

Comparing two versions is then a dictionary comparison that never reads the files:

```python
old = {"a": "h1", "b": "h2", "c": "h3"}
new = {"a": "h1", "b": "h9", "d": "h4"}

added = sorted(set(new) - set(old))
removed = sorted(set(old) - set(new))
modified = sorted(p for p in set(old) & set(new) if old[p] != new[p])
print(added, removed, modified)   # ['d'] ['c'] ['b']
```

The store keeps each blob under its own hash, so saving the same bytes twice stores them once. Save three blobs: two identical 10-byte blobs and one 5-byte blob. Without deduplication that is 25 bytes. The store holds only 15 bytes, in 2 unique blobs.

Checking out a version must be strict. A missing blob raises `FileNotFoundError`. A blob whose bytes no longer hash to its key is corrupt and raises `ValueError`. Because the key is a checksum, the check costs one hash and removes a whole class of bugs, such as training on a silently changed dataset.

_Practice:_ [Build a Directory Manifest](problem:python-directory-manifest)

_Practice:_ [Diff Two Dataset Versions](problem:python-diff-manifests)

_Practice:_ [A Deduplicating Content-Addressed Store](problem:python-content-addressed-store)

_Practice:_ [Check Out a Dataset Version Safely](problem:python-verified-checkout)

## Docker layers and the build cache

A Docker image is a stack of layers, one per instruction. Docker reuses a layer only when nothing it depends on has changed, and it re-runs every layer below a changed one. Caching works like a prefix match. The first step that differs, and every step after it, rebuild.

Order matters for speed. Put slow, stable steps first:

```dockerfile
# Slow: any source edit invalidates the install
COPY . .
RUN pip install -r requirements.txt

# Fast: the install only reruns when requirements.txt changes
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
```

Editing `app.py` in the fast version invalidates only the last `COPY`. The install stays cached.

Image tags are also mutable pointers. The tag `python:3.12` can be moved to a new image at any time. A digest names the exact content, and pinning it guarantees the same base image:

```dockerfile
FROM alpine:3.21@sha256:a8560b36e8b8210634f77d9f7f9efd7ffa463e380b75e2e74aff4511df3ef88c
```

When parsing a reference, a colon can be a tag or a registry port. `localhost:5000/app` has a port and no tag. Only a colon in the last path segment is a tag. A reference with neither a tag nor a digest is treated as `latest`, which is the least reproducible choice.

_Practice:_ [Which Layers Does Docker Rebuild?](problem:python-layer-cache-cascade)

_Practice:_ [Order a Dockerfile for the Build Cache](problem:python-dockerfile-rebuild-cost)

_Practice:_ [Is This Image Reference Pinned?](problem:python-parse-image-reference)

## Common mistakes

- **Comparing versions as text.** `"1.10" > "1.9"` is `False`. Compare integer tuples.
- **Treating a pin as proof of content.** `==1.2.0` does not check the file. Add hashes.
- **Adding one hash and forgetting the rest.** Hash-checking mode requires hashes for every requirement, including indirect ones.
- **Hashing a directory by listing files in filesystem order.** The digest changes between machines. Sort the entries by path.
- **Using a tag such as `latest` in a Dockerfile.** The tag moves. Pin a digest.
- **Copying the whole source before installing packages.** Each edit then reruns the install. Copy the requirements file first.

## Check yourself

1. Why does `pandas>=2.0` make an environment unreproducible, even when the version it installs looks fine?
2. Why is `"1.10" > "1.9"` `False`, and what comparison fixes it?
3. In the cache model, `rebuilt_steps` returns `[3]` for a change in the fourth step of a four-step build (indexes start at 0). What would it return if the first step changed?
4. In the store example, why is `stored_bytes` 15 and not 25?
5. Why does a changed blob raise `ValueError` even though the store found it?
6. For `localhost:5000/app`, why is `5000` not a tag?

<details class="answers">
<summary>Show answers</summary>

1. The range allows any newer release, so two installs at different times can get different versions. A pin with `==` fixes one release.
2. Strings compare character by character, so `"1"` then `"0"` loses to `"9"`. Compare tuples of integers, such as `(1, 10)` against `(1, 9)`.
3. `[0, 1, 2, 3]`. A changed step invalidates itself and every step after it, so the cascade starts at the first step.
4. Two of the three blobs are identical, so only one 10-byte blob and one 5-byte blob are stored, a total of 15 bytes.
5. The key is the hash of the correct bytes. If the stored bytes do not hash to that key, the stored data is corrupt or was altered, so the store refuses to return it.
6. The colon is in the first path segment, before the `/`, so it marks a registry port. A tag can only follow a colon in the last path segment.

</details>
