# Functions and Errors

A function packages logic under a name so you can reuse it. Most data code is built from small functions that take inputs, return results and fail loudly when something is wrong. This chapter covers how Python passes arguments, where names are looked up, how functions can be passed around as values, and how errors move through a program.

## Functions return values

`def` creates a function object and binds it to a name. Calling it runs the body with the arguments bound to the parameters.

```python
def add(a, b):
    return a + b

print(add(3, 4))   # 7
```

`return` ends the call and hands back one value. Returning several values actually returns one tuple, which the caller can unpack:

```python
def min_max(values):
    return min(values), max(values)

low, high = min_max([4, 1, 9])
print(low, high)   # 1 9
```

Printing and returning are different. A function with no `return` gives `None`, even if it printed something. If you store a result that you expected to be a number and get `None`, check for a missing `return`.

## Arguments: positional, keyword and defaults

Positional arguments match parameters by place. Keyword arguments match by name, so their order does not matter. Positional arguments must come first in a call.

```python
def describe(name, age, city="Unknown"):
    return f"{name}, {age}, {city}"

print(describe("Asha", 19))                     # Asha, 19, Unknown
print(describe("Asha", age=19, city="Delhi"))   # Asha, 19, Delhi
```

Defaults are evaluated **once**, when the `def` runs. A mutable default is shared by every call that leaves it out, so values pile up across calls:

```python
def collect_bad(value, items=[]):
    items.append(value)
    return items

print(collect_bad(1))   # [1]
print(collect_bad(2))   # [1, 2], the same list again
```

The fix is a `None` default, with a fresh list made inside the body:

```python
def collect(value, items=None):
    if items is None:
        items = []
    items.append(value)
    return items

print(collect(1), collect(2))   # [1] [2]
```

`*args` gathers extra positional arguments into a tuple. `**kwargs` gathers extra keyword arguments into a dict. Both forms also unpack when calling. `total(*values)` passes each item, and `configure(**options)` passes each key as a keyword.

## Scope and the global statement

A name assigned inside a function is local to that call. Reading a name that is not assigned locally looks outward, first to enclosing functions and then to module globals.

Assigning to a name creates a local variable, even if a global of the same name exists. The `global` statement changes that for one function. Mutating an object does not need `global`, because the name itself is never rebound:

```python
limit = 100
items = []

def change_limit():
    global limit
    limit = 200

def add_item(x):
    items.append(x)      # mutation: no global statement needed

change_limit()
add_item(5)
print(limit, items)      # 200 [5]
```

Global state makes functions hard to test, so pass values in as arguments wherever you can.

_Practice:_ [Scope](problem:python-functions-scope)

## Functions as values and closures

A function is an object, like a number or a list. `f = square` binds a second name to the same function object. `square(5)` calls it. Functions can go in lists and dicts, and they can be passed to other functions.

```python
def apply_twice(function, value):
    return function(function(value))

print(apply_twice(lambda x: x + 3, 10))   # 16
```

A **closure** is an inner function that keeps access to variables of its enclosing function, even after the outer call has returned. `nonlocal` lets it rebind them:

```python
def make_counter():
    count = 0
    def next_count():
        nonlocal count
        count += 1
        return count
    return next_count

counter = make_counter()
print(counter(), counter(), counter())   # 1 2 3
```

Each call of `make_counter()` creates a separate `count`. Closures are how small configured functions keep their settings without globals.

A pipeline is a good use of this. The function below returns a function that applies each step in order:

```python
def make_pipeline(*steps):
    def run(x):
        for step in steps:
            x = step(x)
        return x
    return run

pipeline = make_pipeline(lambda x: x + 2, lambda x: x * 3)
print(pipeline(4))    # (4 + 2) * 3 = 18
```

_Practice:_ [Defining & Calling](problem:python-functions-defining-calling)

_Practice:_ [Arguments](problem:python-functions-arguments)

_Practice:_ [Closures & Decorators](problem:python-functions-closures-decorators)

## Decorators

A decorator is a function that takes a function and returns a wrapper. `@announce` above a `def` does the same as `greet = announce(greet)`.

```python
def announce(function):
    def wrapper(*args, **kwargs):
        print("start")
        result = function(*args, **kwargs)
        print("end")
        return result          # without this, callers silently get None
    return wrapper

@announce
def add(a, b):
    return a + b

print(add(2, 3))
# start
# end
# 5
```

The wrapper uses `*args` and `**kwargs` so it works for any signature. It must return the wrapped result. Forgetting that return is a common decorator bug.

_Practice:_ [Functions as Objects](problem:python-functions-as-objects)

## Raising and catching exceptions

An exception is an object whose class inherits from `Exception`. Raising it stops the current function at that line. Python then looks for a handler in the same function. If there is none, the call is abandoned, its locals are dropped, and the error moves to the caller. This repeats up the chain until a handler catches it or the program stops.

```python
def parse_age(text):
    age = int(text)              # raises ValueError for "abc"
    if age < 0:
        raise ValueError("age cannot be negative")
    return age

try:
    value = parse_age("abc")
except ValueError as error:
    print("bad input:", error)   # bad input: invalid literal for int() with base 10: 'abc'
    value = 0
else:
    print("parsed")              # runs only if nothing was raised
finally:
    print("done")                # runs in every case
```

Catch the narrowest type you can. A broad `except Exception` hides bugs. Put code that should not be protected in `else`, so a bug there is not caught by mistake.

A custom exception adds structured data for handlers to read. Use `from` to keep the underlying cause when you translate an error:

```python
class LoadError(Exception):
    pass

def load(path):
    try:
        raise FileNotFoundError(path)   # stands in for a real failed read
    except FileNotFoundError as cause:
        raise LoadError(f"cannot load {path}") from cause

try:
    load("model.bin")
except LoadError as error:
    print(error, "| cause:", type(error.__cause__).__name__)
    # cannot load model.bin | cause: FileNotFoundError
```

A bare `raise` inside an `except` block re-raises the same exception. `assert` is for checking your own assumptions. It is removed when Python runs with optimizations, so it must not validate user input.

_Practice:_ [Exceptions & Program Flow](problem:python-errors-exceptions-and-flow)

_Practice:_ [Handling Exceptions](problem:python-errors-try-except-else-finally)

_Practice:_ [Raising Custom Exceptions](problem:python-errors-raising-custom-exceptions)

## Common mistakes

- **Using a mutable default such as `items=[]`.** The list is shared across calls. Use `None` and create the list inside the body.
- **Assuming a function returned a value because it printed one.** Printing does not return. Add the `return`.
- **Writing `global` when you only mutate.** `items.append(x)` works without it. `global` is needed only to rebind the name.
- **Forgetting to return the wrapped result in a decorator.** The caller gets `None`.
- **Catching `Exception` around a large block.** Narrow the `try` block and the exception type, so real bugs still surface.
- **Dropping the cause when translating an error.** Use `raise NewError(...) from error`.

## Check yourself

1. What does `collect_bad(2)` return after `collect_bad(1)` was called, and why?
2. What is the result of `min_max([4, 1, 9])` when unpacked into two names?
3. In `make_counter`, what does `nonlocal` allow that a plain assignment would not?
4. What does `pipeline(4)` return for `make_pipeline(lambda x: x + 2, lambda x: x * 3)`?
5. Which blocks in a `try` / `except` / `else` / `finally` run when `int("x")` raises?
6. What does `new_error.__cause__` hold after `raise NewError(...) from error`?

<details class="answers">
<summary>Show answers</summary>

1. `[1, 2]`. The default list is created once when `def` runs, so both calls append to the same list.
2. `low` is `1` and `high` is `9`. The function returns one tuple, and unpacking splits it.
3. `nonlocal` lets the inner function rebind `count` in the enclosing scope. A plain assignment would create a new local variable and leave the outer `count` unchanged.
4. `18`, computed as $(4 + 2) \times 3$.
5. The `try` block up to the error, then `except`, then `finally`. The `else` block does not run.
6. The original exception object, `error`.

</details>
