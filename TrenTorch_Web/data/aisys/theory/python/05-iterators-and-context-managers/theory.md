# Iterators and Context Managers

Data rarely fits in memory all at once. A dataset may be a file of millions of lines, or a stream from a network. Python handles this with **iterators**, which produce one item at a time, and **generators**, which are the easiest way to write them. Context managers handle the other half of resource work. They make sure a file, lock or setting is released even when something fails in the middle.

## Iterables and iterators

An **iterable** is anything you can loop over. A list, string, dict or range is an iterable. An **iterator** is the object that remembers where you are. `iter()` asks an iterable for a fresh iterator, and `next()` asks the iterator for its next item:

```python
values = [10, 20, 30]
it = iter(values)
print(next(it), next(it), next(it))   # 10 20 30
print(next(it, "done"))               # done, the default avoids StopIteration
```

The list keeps no position. The iterator does. Each `iter(values)` call gives a separate iterator, so two loops over one list do not interfere. An iterator returns itself from `iter()`, so `iter(it) is it` is `True`. Exhaustion is signalled by raising `StopIteration`, not by returning `None`. A `for` loop catches that signal for you. Do not test `if value is None` to detect the end, because `None` can be a real item.

A `for` loop works like this:

```python
values = [10, 20, 30]
it = iter(values)
while True:
    try:
        item = next(it)
    except StopIteration:
        break
    print(item)
```

## Generators pause at yield

A function that contains `yield` is a generator function. Calling it returns a generator object and runs none of the body. Each `next()` runs the body up to the next `yield`, then pauses with its local variables kept:

```python
def count_up_to(limit):
    value = 0
    while value < limit:
        yield value
        value += 1

g = count_up_to(3)
print(type(g).__name__, list(g), list(g))   # generator [0, 1, 2] []
```

The second `list(g)` is empty because the generator is used up. Generators are single-pass. If you need a second pass, create a new generator or store the results. Because values appear only when requested, a generator over a billion numbers needs no more memory than one over three.

_Practice:_ [Iterables vs Iterators](problem:python-iteration-iterables-vs-iterators)

_Practice:_ [Iteration Protocol](problem:python-iteration-iter-next-stopiteration)

_Practice:_ [Generators](problem:python-iteration-generators-yield)

## Lazy map and filter

`map(function, items)` and `filter(predicate, items)` are lazy. They apply the function only when the next item is requested. They pass the function object itself, not the result of calling it:

```python
mapped = map(lambda x: x * x, [1, 2, 3])
print(list(mapped), list(mapped))           # [1, 4, 9] []
print(list(filter(lambda x: x % 2 == 0, [1, 2, 3, 4])))   # [2, 4]
```

The first `list(mapped)` consumes the iterator. The second sees nothing left. Chaining `filter(p, map(f, xs))` transforms first and selects second. Nothing runs until something asks for a result, so a pipeline of these costs one pass and stores no intermediate lists.

_Practice:_ [Lazy Mapping & Filtering](problem:python-iteration-map-filter)

## Generator expressions versus lists

A list comprehension runs its expression for every item immediately. A generator expression uses parentheses and waits:

```python
calls = []

def f(x):
    calls.append(x)
    return x * 2

lst = [f(x) for x in range(3)]
print(len(calls))                       # 3, all work finished already

calls.clear()
gen = (f(x) for x in range(3))
print(len(calls))                       # 0, nothing has run yet
print(sum(gen), len(calls))             # 6 3, work happens while summing
```

Use a list when you need to index it, read it twice, or see its length. Use a generator expression when a single pass is enough, such as summing the output of a large file. Lazy does not mean free. The generator still holds the source iterable and its own state.

_Practice:_ [Generator Expressions vs List Comprehensions](problem:python-iteration-generator-expressions-vs-comprehensions)

## Context managers guarantee cleanup

A `with` block runs setup, runs the body, and then runs cleanup, even if the body raises. The object after `with` must define `__enter__` and `__exit__`:

```python
class Timer:
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        print("enter", self.name)
        return self

    def __exit__(self, exc_type, exc, tb):
        print("exit", self.name, exc_type.__name__ if exc_type else None)
        return False            # False means: do not hide the exception

try:
    with Timer("job"):
        raise ValueError("boom")
except ValueError:
    print("caught outside")
# enter job
# exit job ValueError
# caught outside
```

`__exit__` receives the exception details. Returning a true value would suppress the exception, which is rarely what you want. For short setup and cleanup, a generator is simpler. Put `yield` inside `try` / `finally`:

```python
from contextlib import contextmanager

@contextmanager
def temporary(settings, key, value):
    old = settings[key]
    settings[key] = value
    try:
        yield
    finally:
        settings[key] = old

s = {"lr": 0.1}
try:
    with temporary(s, "lr", 0.5):
        print("inside", s["lr"])    # inside 0.5
        raise RuntimeError
except RuntimeError:
    pass
print("after", s["lr"])            # after 0.1
```

The `finally` block restores the old value even though the body failed. Without it, the setting would stay at `0.5`.

A job runner combines these ideas. It retries a transient failure, but treats anything else as permanent and raises a custom error with the original cause attached:

```python
class TransientError(Exception):
    pass

class JobFailedError(Exception):
    pass

def run_with_retries(job, attempts=3):
    last = None
    for attempt in range(1, attempts + 1):
        try:
            return job(attempt)
        except TransientError as e:
            last = e
        except Exception as e:
            raise JobFailedError("permanent failure") from e
    raise JobFailedError("gave up") from last

def flaky(n):
    if n < 3:
        raise TransientError("try again")
    return f"ok on attempt {n}"

print(run_with_retries(flaky))    # ok on attempt 3
```

_Practice:_ [Context Managers](problem:python-errors-with-context-managers)

_Practice:_ [Assemble: Job Runner](problem:python-errors-assemble-job-runner)

## Common mistakes

- **Expecting a second pass over a generator.** It is empty after the first pass. Store the results if you need them twice.
- **Testing `value is None` to stop a loop.** Use `for`, or catch `StopIteration`.
- **Calling `next()` without a default at the end of input.** It raises `StopIteration`. Pass a default when the end is normal.
- **Assuming a generator expression is free.** Its work happens on consumption. A side effect can run later than you expect.
- **Returning `True` from `__exit__` by accident.** That silently hides exceptions. Return `False` or `None`.
- **Skipping `finally` for cleanup.** A failure in the middle then leaves the resource open or the setting changed.

## Check yourself

1. Why does `iter(values)` give a new iterator each time, while `iter(it)` returns the same one?
2. What does `list(g)` return the second time for a generator `g`?
3. In `print(sum(gen), len(calls))`, why is the length 3 and not 0?
4. What does `with Timer("job")` print when the body raises `ValueError`, and does the exception reach the `except` block?
5. Why must `yield` sit inside `try` / `finally` in the `temporary` context manager?
6. In `run_with_retries`, what happens to a `KeyError` raised by the job?

<details class="answers">
<summary>Show answers</summary>

1. `iter(values)` on a list creates a new iterator with its own position. An iterator already is its own iterator, so `iter(it)` returns `it`.
2. An empty list. The generator was consumed by the first pass and has nothing left.
3. The sum consumed the generator, which ran `f` once per item, so the call list reached length 3 during the `sum`.
4. It prints `enter job`, then `exit job ValueError`. The `__exit__` method returns `False`, so the exception continues to the `except` block.
5. If the body raises, the code after `yield` still runs, so the old setting is restored. Without `finally`, that cleanup is skipped.
6. It skips the `TransientError` clause and matches `except Exception`. The job fails at once with `JobFailedError`, and the `KeyError` is kept as its cause, with no retry.

</details>
