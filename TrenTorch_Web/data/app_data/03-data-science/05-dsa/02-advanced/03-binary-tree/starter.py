class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


def solve(root: "TreeNode", order: str) -> list[int]:
    """
    root: the root TreeNode of a binary tree, or None for an empty tree
    order: "preorder", "inorder" or "postorder"

    Returns:
        The node values in that traversal order. The tree can be a chain
        of 10 000 nodes, so do not rely on plain recursion.
    """
    # TODO: see Theory (an explicit stack)
    pass
