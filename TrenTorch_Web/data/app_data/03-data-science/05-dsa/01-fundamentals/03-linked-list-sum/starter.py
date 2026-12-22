class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


def solve(l1: "ListNode", l2: "ListNode") -> "ListNode":
    """
    l1, l2: heads of linked lists holding the digits of two non-negative
            numbers, least significant digit first (342 is 2 -> 4 -> 3)

    Returns:
        The head of a new linked list holding the digits of l1 + l2 in the
        same format. Add digit by digit with a carry.
    """
    # TODO: see Theory (a dummy head and a carry)
    pass
