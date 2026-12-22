---
name: dsa-linked-list-sum
title: 'Add Two Numbers (Linked List)'
tags: [dsa]
difficulty: Intermediate
---

## Statement

### The problem

Two non-negative integers are stored in two linked lists, one digit per node, with the **least significant digit first**. So `342` is the list `2 -> 4 -> 3`. Add the two numbers and return the sum as a linked list in the same format.

Implement `solve(l1, l2)`. The `ListNode` class and the signature are already in the editor; do not change `ListNode`.

### Examples

`342 + 465 = 807`: `solve(2->4->3, 5->6->4)` returns `7->0->8`.

`999 + 1 = 1000`: `solve(9->9->9, 1)` returns `0->0->0->1`. The carry creates a new last node.

`0 + 0 = 0`: `solve(0, 0)` returns `0`.

### Constraints

- Each list has 1 to 5000 nodes, and every node holds a digit `0` to `9`.
- There are no leading zeros, except for the number `0` itself.
- The lists can have different lengths.
- Do not convert the lists to Python integers. Add digit by digit with a carry, as you would on paper.

### Hints

<details>
<summary>Hint 1</summary>

Walk both lists together. At each step add the two digits (use `0` for a list that has ended) plus the carry from the previous step.

</details>

<details>
<summary>Hint 2</summary>

The new digit is `total % 10` and the new carry is `total // 10`. Keep going while either list has nodes left **or** the carry is not zero, otherwise `999 + 1` loses its last digit.

</details>

## Theory

### The simple version

Column addition from school: write the numbers one under the other, add the rightmost digits, write the last digit of the result and carry the rest to the next column. A reversed linked list hands you the digits in exactly that order, rightmost first.

### Key principles

- One pass, O(max(m, n)) time, and the output list is the only extra space.
- The carry is at most 1 when adding two digits: `9 + 9 + 1 = 19`.
- A dummy head node removes the special case of "the first node of the result".
- A final carry needs one more node, so the loop must also run while `carry` is not zero.
- Python integers could add the numbers in one line, but real lists can have far more digits than a machine integer holds, which is why this exercise adds digit by digit.

## Explanation

The solution uses a dummy head and a `tail` pointer. In each round it reads the current digit of each list (or 0), adds the carry, appends a node with `total % 10`, and keeps `total // 10` as the next carry. The loop continues while either list or the carry remains, so a leftover carry becomes a final node. It returns `dummy.next`.
