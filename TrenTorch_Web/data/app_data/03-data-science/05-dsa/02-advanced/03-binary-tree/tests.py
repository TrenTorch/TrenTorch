import random

from _load import load_solution

_module = load_solution(__file__)
solve = _module.solve
TreeNode = _module.TreeNode


def build(level):
    """Build a tree from a level-order list; None marks a missing child."""
    if not level or level[0] is None:
        return None
    root = TreeNode(level[0])
    queue = [root]
    i = 1
    head = 0
    while head < len(queue) and i < len(level):
        node = queue[head]
        head += 1
        if i < len(level) and level[i] is not None:
            node.left = TreeNode(level[i])
            queue.append(node.left)
        i += 1
        if i < len(level) and level[i] is not None:
            node.right = TreeNode(level[i])
            queue.append(node.right)
        i += 1
    return root


def pre(n):
    return [] if n is None else [n.val] + pre(n.left) + pre(n.right)


def ino(n):
    return [] if n is None else ino(n.left) + [n.val] + ino(n.right)


def post(n):
    return [] if n is None else post(n.left) + post(n.right) + [n.val]


def test_statement_example():
    root = build([1, None, 2, 3, None, None, None])
    assert solve(root, "preorder") == [1, 2, 3]
    assert solve(root, "inorder") == [1, 3, 2]
    assert solve(root, "postorder") == [3, 2, 1]


def test_empty_tree():
    for order in ("preorder", "inorder", "postorder"):
        assert solve(None, order) == []


def test_single_node():
    root = TreeNode(7)
    for order in ("preorder", "inorder", "postorder"):
        assert solve(root, order) == [7]


def test_full_tree():
    root = build([1, 2, 3, 4, 5, 6, 7])
    assert solve(root, "preorder") == [1, 2, 4, 5, 3, 6, 7]
    assert solve(root, "inorder") == [4, 2, 5, 1, 6, 3, 7]
    assert solve(root, "postorder") == [4, 5, 2, 6, 7, 3, 1]


def test_left_leaning_tree():
    root = build([3, 2, None, 1])
    assert solve(root, "preorder") == [3, 2, 1]
    assert solve(root, "inorder") == [1, 2, 3]
    assert solve(root, "postorder") == [1, 2, 3]


def test_duplicate_values():
    root = build([2, 2, 2])
    assert solve(root, "inorder") == [2, 2, 2]


def test_negative_values():
    root = build([-1, -2, -3])
    assert solve(root, "preorder") == [-1, -2, -3]
    assert solve(root, "inorder") == [-2, -1, -3]
    assert solve(root, "postorder") == [-2, -3, -1]


def test_the_tree_is_not_modified():
    root = build([1, 2, 3, 4, 5])
    before = pre(root), ino(root)
    solve(root, "postorder")
    assert (pre(root), ino(root)) == before


def test_random_trees_against_recursion():
    rng = random.Random(8)
    for _ in range(150):
        n = rng.randint(1, 40)
        level = [rng.randint(-9, 9)]
        for _ in range(n - 1):
            level.append(rng.choice([None, rng.randint(-9, 9), rng.randint(-9, 9)]))
        root = build(level)
        if root is None:
            continue
        assert solve(root, "preorder") == pre(root), level
        assert solve(root, "inorder") == ino(root), level
        assert solve(root, "postorder") == post(root), level


def chain(n, side):
    root = TreeNode(0)
    node = root
    for i in range(1, n):
        child = TreeNode(i)
        setattr(node, side, child)
        node = child
    return root


def test_deep_left_chain():
    n = 10000
    root = chain(n, "left")
    assert solve(root, "preorder") == list(range(n))
    assert solve(root, "inorder") == list(range(n - 1, -1, -1))
    assert solve(root, "postorder") == list(range(n - 1, -1, -1))


def test_deep_right_chain():
    n = 10000
    root = chain(n, "right")
    assert solve(root, "preorder") == list(range(n))
    assert solve(root, "inorder") == list(range(n))
    assert solve(root, "postorder") == list(range(n - 1, -1, -1))
