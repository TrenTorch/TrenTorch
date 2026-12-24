# SQL: Querying and Joins

SQL asks a database for rows. A query names the columns it wants, the table it reads, the rows it keeps, and how to group, sort and combine them. This chapter covers the core clauses and the rules that trip up most beginners: NULL logic, aggregate counts and joins. The examples use SQLite, the database built into Python.

## Selecting and filtering rows

A query starts with `FROM` (which table), then `WHERE` (which rows to keep), then `SELECT` (which columns to show). `SELECT name, email FROM users` keeps every row and only two columns. That is a **projection**. `WHERE age >= 18` keeps only the rows for which the condition is true.

Tables are unordered sets. Without `ORDER BY` the database may return rows in any order, so use `ORDER BY age DESC, id` to sort, with a unique column last to break ties. For pages, `LIMIT 2 OFFSET 2` returns the third and fourth rows. Always pair it with `ORDER BY`, or pages can overlap.

`NULL` means "unknown". Comparing with it gives unknown, not true or false, and `WHERE` keeps only true rows. So `age >= 18` drops a row whose age is `NULL`. Test for missing values with `IS NULL`, never `= NULL`. `DISTINCT` treats all `NULL`s as equal and keeps one of them.

_Practice:_ [SELECT All Rows](problem:db-sql-select-all) · [SELECT Specific Columns](problem:db-sql-select-columns) · [WHERE Filtering](problem:db-sql-where-filter) · [ORDER BY Sorting](problem:db-sql-order-by) · [DISTINCT Deduplication](problem:db-sql-distinct) · [LIMIT Pagination](problem:db-sql-limit) · [IS NULL Checking](problem:db-sql-is-null)

## Combining conditions

`AND` keeps a row only when both sides are true, and `OR` keeps it when either is true. `AND` binds tighter than `OR`, so add parentheses: `(age >= 18 OR parent_consent = 1) AND country = 'IN'`. Inverted ranges are a classic bug. `age < 18 AND age > 65` returns nothing, and `age < 18 OR age > 65` is what "outside a range" means.

`NOT` flips a condition, but `NULL` survives negation as unknown. `name NOT LIKE 'C%'` drops a row whose name is `NULL`. `IN (12, 16, 66)` is shorthand for three equality tests. `BETWEEN 30 AND 40` is inclusive at both ends, so it equals `age >= 30 AND age <= 40`.

`LIKE` matches text. `%` stands for any run of characters and `_` for exactly one. In SQLite, `LIKE` ignores case for ASCII letters. `'%@example.com'` matches an address ending in that domain, and the `@` is what stops `notexample.com` from matching.

_Practice:_ [AND Compound Filtering](problem:db-sql-and-filter) · [OR Alternative Filtering](problem:db-sql-or-filter) · [NOT Negation](problem:db-sql-not) · [LIKE Pattern Matching](problem:db-sql-like) · [IN List Matching](problem:db-sql-in-list) · [BETWEEN Range Filtering](problem:db-sql-between)

## Aggregates and grouping

An aggregate collapses many rows into one value. `COUNT(*)` counts rows, `COUNT(column)` counts non-`NULL` values, and `COUNT(DISTINCT column)` counts different values. Worked example. Orders by users 1, 1, 2, 3, 3, 3 give `COUNT(*) = 6`, but only three different customers, so `COUNT(DISTINCT user_id) = 3`. Counting rows overstates the number of customers. `AVG`, `SUM`, `MIN` and `MAX` skip `NULL`s too. With ages 20, 30, 40, `NULL`, 50, `AVG(age)` is $140 / 4 = 35.0$, not $140 / 5 = 28.0$.

`GROUP BY` puts rows with the same key into one group, and each aggregate is computed per group. Every selected column must be grouped or aggregated. `HAVING` filters groups after aggregating, so `HAVING COUNT(*) > 1` keeps repeat customers. `WHERE` filters rows before grouping and cannot use an aggregate. Put a plain-column condition in `WHERE`, because it discards rows earlier and does less work.

`SUM` of no rows returns `NULL`, not 0. Use `COALESCE(SUM(amount), 0)` when you need a number. For money, round the result rather than trusting floating-point sums.

_Practice:_ [COUNT Aggregation](problem:db-sql-count) · [AVG Averaging](problem:db-sql-avg) · [GROUP BY Aggregation](problem:db-sql-group-by) · [HAVING Filtering Groups](problem:db-sql-having) · [SUM with GROUP BY](problem:db-sql-sum-group) · [MAX and MIN](problem:db-sql-max-min) · [DISTINCT COUNT](problem:db-sql-distinct-count)

## Joins

A join matches rows across tables on a condition. `INNER JOIN` keeps only pairs that match. `LEFT JOIN` keeps every left row and fills the right columns with `NULL` when nothing matches. `RIGHT JOIN` is the mirror image, and `CROSS JOIN` pairs every row with every row.

The mistake to avoid is counting through a left join. A user with no orders produces one row where `o.id` is `NULL`. Worked example, run below. The count of `*` says 1, which is wrong. The count of `o.id` says 0, which is right.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER);
INSERT INTO users VALUES (1, 'Asha'), (2, 'Ben'), (3, 'Cara');
INSERT INTO orders VALUES (1, 1), (2, 1), (3, 2);
""")
rows = db.execute("""
    SELECT u.name, COUNT(*) AS wrong, COUNT(o.id) AS right
    FROM users u LEFT JOIN orders o ON o.user_id = u.id
    GROUP BY u.id, u.name
""").fetchall()
for row in rows:
    print(row)
```

Output: `('Asha', 2, 2)`, `('Ben', 1, 1)`, `('Cara', 1, 0)`

A `WHERE` condition on the right table, placed after a left join, drops the `NULL`-filled rows and quietly turns the join into an inner join. Put that condition in `ON`. To find users with no orders, left join and keep `o.id IS NULL`.

A **self join** joins a table to itself, with two aliases, to follow a link such as `manager_id`. A chain of joins works one link at a time. A `CROSS JOIN` of 2 colours and 3 sizes gives $2 \times 3 = 6$ rows. A forgotten `ON` clause makes an ordinary join degrade into a cross join, which can produce 100,000,000 rows from two 10,000-row tables.

_Practice:_ [INNER JOIN Combining Tables](problem:db-sql-join) · [LEFT JOIN Preserving Left Table](problem:db-sql-left-join) · [RIGHT JOIN](problem:db-sql-right-join) · [CROSS JOIN](problem:db-sql-cross-join) · [SELF JOIN](problem:db-sql-self-join) · [MULTIPLE JOIN](problem:db-sql-multiple-join)

## Combining and computing results

`UNION` stacks the rows of two queries with the same number of columns and removes exact duplicates. `UNION ALL` keeps duplicates and is faster. A union adds rows, while a join adds columns. An `ORDER BY` at the end applies to the combined result.

`CASE WHEN` is an if-else for SQL. The first true branch wins, so order the branches from the most specific. Without `ELSE`, unmatched rows get `NULL`. For example, `WHEN age < 18 THEN 'minor' WHEN age < 65 THEN 'adult' ELSE 'senior'` needs no `age >= 18` check, because the first branch already caught the minors.

`||` joins text, and a `NULL` piece makes the whole result `NULL`. `first_name || COALESCE(' ' || last_name, '')` keeps the first name alone when the last name is missing. SQLite has no `CONCAT()` in the version this site uses.

The **Nth highest** value needs distinct values first. `SELECT DISTINCT age ... ORDER BY age DESC LIMIT 1 OFFSET 1` gives the second-highest distinct age. Without `DISTINCT`, two users aged 40 would occupy the first two positions, and the query would return 40.

_Practice:_ [UNION Combining Queries](problem:db-sql-union) · [CASE WHEN](problem:db-sql-case-when) · [String CONCAT](problem:db-sql-concat) · [NTH Highest Value](problem:db-sql-nth-highest)

## Common mistakes

- **Testing NULL with `=`.** `email = NULL` returns no rows. Fix: use `email IS NULL`.
- **Counting with `COUNT(*)` after a left join.** Fix: count a column from the right table, such as `COUNT(o.id)`.
- **Using an aggregate in `WHERE`.** `WHERE COUNT(*) > 1` is an error. Fix: move it to `HAVING`.
- **Forgetting `ON`.** The result becomes a cross join with a huge row count. Fix: write the condition every time.
- **Selecting a non-grouped column.** Fix: group it or aggregate it. SQLite may hide this bug by picking an arbitrary value.

## Check yourself

1. Why does `WHERE age >= 18` drop a user whose age is `NULL`, and what query finds those users?
2. Orders are by users 1, 1, 2, 3, 3, 3. What do `COUNT(*)` and `COUNT(DISTINCT user_id)` return, and why does it matter?
3. A `LEFT JOIN` counts `COUNT(*)` per user, and a user with no orders shows 1. Why, and what should you write instead?
4. Why must `HAVING COUNT(*) > 1` not be written in `WHERE`?
5. Why does the second-highest query need `DISTINCT` when two users share the top age?

<details class="answers">
<summary>Show answers</summary>

1. A comparison with `NULL` is unknown, and `WHERE` keeps only true rows. Use `WHERE age IS NULL`.
2. `COUNT(*)` returns 6, one per order. `COUNT(DISTINCT user_id)` returns 3, one per customer. Using the row count overstates the number of customers.
3. The left join keeps that user with one row where `o.id` is `NULL`, and `COUNT(*)` counts that row. Write `COUNT(o.id)`, which skips `NULL`s and gives 0.
4. `WHERE` runs before grouping, when there are no aggregates yet. Aggregate conditions belong in `HAVING`, which runs after grouping.
5. Without `DISTINCT`, the two users aged 40 take positions 1 and 2, and "second highest" returns 40 again. `DISTINCT` collapses the tie first.

</details>
