# Objects and Classes

Everything in Python is an object. Each object has an identity (its address), a type and a value. Names do not hold objects. They hold addresses that point at objects. Most surprising behavior in Python comes from this one fact, so it is worth getting clear first. Then this chapter builds classes on top of it.

## Names, identity and mutation

Assignment copies an address. It never copies the object:

```python
x = [1, 2, 3]
y = x
print(y is x, id(x) == id(y))   # True True
```

`id(obj)` returns the address an object lives at. `is` compares addresses, and `==` compares values. Two separately built lists with equal contents are `==` but not `is`.

Two operations look alike and behave differently:

- **Reassignment** changes what a name points to. Other names that point to the old object are not affected.
- **Mutation** changes the object itself. Every name that points to it sees the change.

```python
x = [1, 2, 3]
before = id(x)
x.append(4)             # mutation: same object
print(before == id(x))  # True
x = x + [5]             # reassignment: a new list
print(before == id(x))  # False
```

Whether a change is shared depends on the type. `int`, `float`, `str` and `tuple` are immutable, so their operations always make new objects. `list`, `dict` and `set` are mutable, so their methods change the object in place. A tuple can hold a list, and the list can still change even though the tuple's slots cannot.

_Practice:_ [Objects, Names & Assignment](problem:python-names-objects-names)

## Arguments and mutable defaults

When you call `f(x)`, the parameter receives a copy of the **address** in `x`. The object is not copied. A function that mutates its argument changes the caller's object. A function that rebinds its parameter changes only its own name.

Default values are created once, when `def` runs. A mutable default is therefore shared by every call that does not pass the argument:

```python
def add_bad(item, bucket=[]):
    bucket.append(item)
    return bucket

print(add_bad("a"), add_bad("b"))   # ['a', 'b'] ['a', 'b']
```

Both calls return the same list. The first result shows `'b'` too, because it is the same object. Default to `None` and create the list inside the function:

```python
def add_item(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket

print(add_item("a"), add_item("b"))   # ['a'] ['b']
```

## Views share a buffer

A **view** is an object that describes part of another object's data and stores no data of its own. NumPy arrays work this way, and the idea is easy to build by hand. This small class keeps one list as a buffer and exposes positions chosen by a `range`:

```python
class View:
    def __init__(self, buffer, indices):
        self.buffer = buffer
        self.indices = indices

    def __getitem__(self, i):
        if isinstance(i, slice):
            return View(self.buffer, self.indices[i])   # a view of the view
        return self.buffer[self.indices[i]]

    def __setitem__(self, i, value):
        self.buffer[self.indices[i]] = value

    def __len__(self):
        return len(self.indices)

buf = [0, 1, 2, 3, 4, 5]
v = View(buf, range(1, 5))
v[0] = 99
print(buf)              # [0, 99, 2, 3, 4, 5]
w = v[1:3]              # slicing a range gives a range, so this is still a view
w[0] = -7
print(buf)              # [0, 99, -7, 3, 4, 5]
```

Writing through `v` or `w` changes `buf`. Slicing only copies the `range`, which is a few numbers. The `buf` list is never duplicated. Creating a true copy would need `list(v)`, which builds a new list. Remember this when you slice arrays of real data. A slice is usually a view, and a view changes what it points to.

_Practice:_ [Identity & Equality](problem:python-names-identity)

_Practice:_ [Reassignment vs Mutation](problem:python-names-mutation)

_Practice:_ [Arguments & Mutable Defaults](problem:python-names-arguments-defaults)

_Practice:_ [Views vs Copies](problem:python-names-views-copies)

## Classes and instances

A class defines a new type. Calling the class creates an **instance**. `__init__` runs right after the instance is created, and it sets the instance's own attributes:

```python
class Counter:
    instances = 0                      # class attribute: one slot, shared

    def __init__(self, label):
        self.label = label             # instance attribute: one per object
        Counter.instances += 1

a = Counter("a")
b = Counter("b")
print(Counter.instances, a.instances)  # 2 2
print(a.__dict__)                      # {'label': 'a'}
```

Lookup on `a.instances` checks the instance first and then the class. Assigning `a.instances = 5` would create an instance attribute that hides the class value for `a` only. Always assign shared counters through the class name, as `Counter.instances += 1` does here.

A method is a function defined in the class body. `a.describe()` passes `a` as the first argument, named `self` by convention. Mutable class attributes are shared by all instances. Put per-instance lists in `__init__`.

_Practice:_ [Classes, Instances & **init**](problem:python-oop-classes-instances)

_Practice:_ [Methods, self & Class Attributes](problem:python-oop-methods-attributes)

## Special methods and inheritance

Special methods, written with double underscores, let your class work with built-in syntax. Python calls them for you:

```python
class Vec:
    def __init__(self, *xs):
        self._xs = list(xs)

    def __repr__(self):
        return f"Vec{tuple(self._xs)}"

    def __eq__(self, other):
        if not isinstance(other, Vec):
            return NotImplemented
        return self._xs == other._xs

    def __len__(self):
        return len(self._xs)

    def __getitem__(self, i):
        if isinstance(i, slice):
            return Vec(*self._xs[i])
        return self._xs[i]

v = Vec(1, 2, 3)
print(v, v == Vec(1, 2, 3), len(v), v[0], v[1:])   # Vec(1, 2, 3) True 3 1 Vec(2, 3)
```

Defining `__eq__` without `__hash__` makes instances unhashable. `hash(v)` raises `TypeError`. Return `NotImplemented`, not `False`, for types you do not understand, so Python can try the other operand.

Inheritance lets a subclass reuse and change a parent. Lookup follows the class's method resolution order. `super()` calls the parent's version:

```python
class Shape:
    def describe(self):
        return f"{type(self).__name__} area {self.area():.2f}"

class Square(Shape):
    def __init__(self, side):
        self.side = side
    def area(self):
        return self.side * self.side

class Circle(Shape):
    def __init__(self, r):
        self.r = r
    def area(self):
        return 3.14159 * self.r ** 2

print(Square(3).describe(), "|", Circle(1).describe())
# Square area 9.00 | Circle area 3.14
```

`describe` lives in `Shape`, but `self.area()` runs the version for the actual object. That is polymorphism.

_Practice:_ [Special (Dunder) Methods](problem:python-oop-dunder-methods)

_Practice:_ [Inheritance & Duck Typing](problem:python-oop-inheritance-duck-typing)

Python code often skips type checks and asks for capabilities instead. This is **duck typing**. A function that only calls `len(c)` and iterates over `c` works for lists, strings, dicts and your own class with `__len__`. For example, `sum(len(i) for i in [[1, 2], "abc", (1,), {1: 2}])` gives `2 + 3 + 1 + 1 = 7`. Let an error appear if an object lacks the capability, or catch `TypeError` where you need a fallback.

## Common mistakes

- **Expecting `b = a` to copy.** Both names point at one object. Use `a.copy()` or `list(a)` for a shallow copy.
- **Using `is` to compare values.** `is` checks identity. Use `==` for equal contents and `is None` for the `None` check.
- **Mutable default arguments.** The list is created once and shared. Default to `None`.
- **Writing `self.instances += 1` for a class counter.** This creates an instance attribute. Use `Counter.instances += 1`.
- **Forgetting `super().__init__()`.** The parent's attributes are never set.
- **Defining `__eq__` and then using the object as a dict key.** Without `__hash__`, the object is unhashable.

## Check yourself

1. After `y = x` and `x = x + [4]`, does `y` see the 4? Why?
2. Why does `add_bad("a")` return a list that also shows `"b"` after the second call?
3. In `View`, what does `w = v[1:3]` copy, and what does `w[0] = -7` change?
4. In `Counter`, why is `Counter.instances += 1` written through the class name?
5. What does `v == 5` return for the `Vec` class, and why is it not an error?
6. In the duck-typing example, what is the sum and why?

<details class="answers">
<summary>Show answers</summary>

1. No. `x = x + [4]` creates a new list and rebinds `x`. `y` still points at the original list, which has no 4.
2. Both calls mutate and return the same default list object. Printing shows its final contents for both results.
3. It copies only the `range` of indices, not the buffer. Setting `w[0]` changes `buf[2]`, the position that `w` refers to.
4. Assigning through an instance would create an instance attribute that hides the class value for that instance only.
5. It returns `False`. `__eq__` returns `NotImplemented`, so Python tries the reverse and then falls back to identity, which is `False`.
6. `7`, because `len` gives 2 for the nested list, 3 for `"abc"`, 1 for the tuple and 1 for the dict.

</details>
