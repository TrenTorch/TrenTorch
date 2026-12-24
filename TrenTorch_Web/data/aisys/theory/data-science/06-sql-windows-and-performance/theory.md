# SQL: Windows and Performance

This chapter covers harder answers, such as "above my own group's average" or "what happened next", and what makes a query fast. The examples use SQLite.

## Subqueries and CTEs

A **subquery** is a query inside brackets whose answer the outer query uses. A scalar subquery returns one value. `WHERE age > (SELECT AVG(age) FROM users)` compares each user with the overall average. You cannot write `WHERE age > AVG(age)`, because aggregates are computed after `WHERE` has filtered the rows.

A **correlated** subquery refers to the outer row, so it is recomputed for each row. `WHERE salary > (SELECT AVG(salary) FROM employees WHERE department = e.department)` compares each employee with their own department. It can be slow on large tables, and a grouped join or a window gives the same answer.

A **common table expression** (CTE) names an intermediate result with `WITH`. It makes a long query readable in steps, and a CTE can be referred to several times. In SQLite, `AS MATERIALIZED` computes it once and stores the result for the whole statement.

_Practice:_ [Subqueries: Nested Queries](problem:db-sql-subquery) · [Correlated Subqueries: Row-by-Row](problem:db-sql-correlated) · [Common Table Expressions (CTE): Named Queries](problem:db-sql-cte)

## Ranking and neighbours with window functions

A window function has an `OVER (...)` clause. `PARTITION BY` splits the rows into independent groups, and `ORDER BY` sets the order inside each group. The rows are not collapsed.

Three ranking functions differ only in how they treat ties. Worked example. Four people have ages 40, 35, 35 and 28.

| Function       | Ranks                |
| -------------- | -------------------- |
| `ROW_NUMBER()` | 1, 2, 3, 4           |
| `RANK()`       | 1, 2, 2, 4 (skips 3) |
| `DENSE_RANK()` | 1, 2, 2, 3 (no gap)  |

`RANK` is the sports-standings version, and `DENSE_RANK` gives the Nth distinct level. `ROW_NUMBER` never repeats a number, which makes it useful for pagination and for keeping one row per group.

`LAG(x)` reads the previous row's value and `LEAD(x)` the next row's. Both return `NULL` at the edge of the partition. Month-over-month change is $\text{revenue} - \text{LAG}(\text{revenue})$. Worked example. Revenue of 100, then 120, then 90 gives changes of +20% and then -25%, since $(90 - 120)/120 = -0.25$. Use `PARTITION BY customer_id` so each customer's timeline stands alone. Without it, the last event of one user would see the first event of the next.

You cannot filter on a window result in `WHERE`. Put the query in a CTE and filter in the outer `SELECT`.

_Practice:_ [RANK: Window Function with Gaps](problem:db-sql-rank) · [DENSE_RANK: Window Function without Gaps](problem:db-sql-dense-rank) · [ROW_NUMBER: Unique Sequential Numbering](problem:db-sql-row-number) · [LAG: Access Previous Row](problem:db-sql-lag) · [LEAD: Access Next Row](problem:db-sql-lead)

## Recursive queries and dates

A **recursive CTE** walks a hierarchy. Its anchor query produces the first rows. The recursive step joins the table to the rows found in the previous round. The loop stops when a round adds nothing. A cycle, such as A managing B and B managing A, never stops, so add a depth limit or use `UNION`, which drops repeated rows.

```sql
WITH RECURSIVE reports(id, name, depth) AS (
  SELECT id, name, 1 FROM employees WHERE manager_id = 1
  UNION ALL
  SELECT e.id, e.name, r.depth + 1
  FROM employees e JOIN reports r ON e.manager_id = r.id
)
SELECT id, name, depth FROM reports;
```

SQLite has no date type. Dates are stored as text such as `'2024-06-30'`, and date functions read them. `julianday` turns a date into a number, so subtracting two gives days. Worked example. `julianday('2024-06-30') - julianday('2024-01-01')` is 181.0. `date('2024-06-30', '+7 days')` is `'2024-07-07'`.

Completed years are not days divided by 365, because leap years make that drift. Compare calendar parts instead. Avoid `date('now')` in reports, since the result changes every day. An explicit "as of" date makes a report reproducible.

_Practice:_ [Recursive CTE: Hierarchical Data](problem:db-sql-recursive-cte) · [Date Functions: Time Calculations](problem:db-sql-date-diff)

## Indexes and the query planner

An index is a sorted B-tree on one or more columns. It turns a full **scan** into a **search**. `EXPLAIN QUERY PLAN` shows which one the planner picked, without running the query. The code below uses 5,000 orders and an index on `customer_id`, and it prints the plan that results.

```python
import sqlite3

c = sqlite3.connect(":memory:")
c.execute("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, total REAL)")
c.executemany("INSERT INTO orders (customer_id, total) VALUES (?, ?)",
              [(i % 500, i * 1.0) for i in range(5000)])
c.execute("CREATE INDEX idx_orders_customer ON orders(customer_id)")
c.execute("ANALYZE")
for sql in ["SELECT * FROM orders WHERE customer_id = 42",
            "SELECT * FROM orders WHERE total > 90"]:
    print([row[3] for row in c.execute("EXPLAIN QUERY PLAN " + sql)])
print(c.execute("SELECT idx, stat FROM sqlite_stat1").fetchall())
```

Output: `['SEARCH orders USING INDEX idx_orders_customer (customer_id=?)']`, then `['SCAN orders']`, then `[('idx_orders_customer', '5000 10')]`.

The statistic `5000 10` means 5,000 rows and about 10 rows per customer. An equality lookup returns 0.2% of the table, so the index wins. Selectivity is the fraction of rows a condition keeps. A condition keeping most rows is faster as a plain scan, because index lookups jump around the disk while a scan reads pages in order. A common rule of thumb puts the break-even somewhere between 5% and 20%.

A predicate is **sargable** when the planner can use an index for it. Wrapping the column in a function breaks that. `strftime('%Y-%m', event_date) = '2024-03'` scans the table, while `event_date >= '2024-03-01' AND event_date < '2024-04-01'` searches a slice of the index. The same rule applies to `amount + 10 > 100`, which should be written as `amount > 90`.

A hint such as `INDEXED BY` overrides the planner. It is a debugging tool, because it becomes wrong silently when the data changes. Fix the statistics with `ANALYZE` first.

_Practice:_ [Indexes: Turning Scans into Searches](problem:db-sql-perf-indexing-basics) · [Reading EXPLAIN QUERY PLAN](problem:db-sql-perf-explain-plan) · [Query Hints: INDEXED BY](problem:db-sql-perf-query-hints) · [Join Order Optimization](problem:db-sql-perf-join-order) · [Partition Pruning with Range Predicates](problem:db-sql-perf-partition-pruning) · [Table Statistics with ANALYZE](problem:db-sql-perf-statistics) · [Schema Introspection with PRAGMA](problem:db-sql-perf-execution-context) · [Value Distributions (Histograms)](problem:db-sql-perf-histogram-stats) · [A Tiny Cost Model: Selectivity](problem:db-sql-perf-cost-model)

A join runs as nested loops. Put the table with fewer rows after filtering on the outside, and index the join column of the inner table.

## Reusing work

A **materialized view** stores a query result as a table. Reads are cheap, but the copy goes stale until you refresh it. SQLite has no built-in one, so you emulate it with `CREATE TABLE ... AS SELECT` and rebuild it on a schedule. A dashboard that aggregates 2,000 sales rows on every page view can read 4 pre-aggregated rows instead.

`WITH totals AS MATERIALIZED (...)` does the same inside one statement. Without it, a query that needs the per-customer totals twice, once for the average and once for the rows, may aggregate twice. With it, SQLite computes the CTE once and every reference reads the stored result.

Cached data can go stale and uses memory.

_Practice:_ [Materialized Views (Emulated in SQLite)](problem:db-sql-perf-materialized-view) · [Query Caching with Materialized CTEs](problem:db-sql-perf-query-cache)

## Common mistakes

- **Wrapping an indexed column in a function.** `strftime(...) = '2024-03'` cannot use the index. Fix: compare against a range of raw values.
- **Using a scalar subquery that returns many rows.** SQLite silently uses the first row. Fix: make sure the subquery returns exactly one row, usually an aggregate.
- **Assuming a window function filters.** Fix: wrap the window in a CTE and filter the outer query.
- **Forgetting `PARTITION BY` on `LEAD` or `LAG`.** Fix: partition by the entity, such as the user, so each timeline stays separate.
- **Trusting a stale plan.** Fix: run `ANALYZE` after large changes, and check with `EXPLAIN QUERY PLAN`.

## Check yourself

1. Why does `WHERE salary > (SELECT AVG(salary) FROM employees WHERE department = e.department)` compare each employee with their own department?
2. Four people have ages 40, 35, 35, 28. What ranks do `RANK()` and `DENSE_RANK()` give the 28-year-old?
3. Why is `strftime('%Y-%m', event_date) = '2024-03'` slower than a range on `event_date`?
4. Why does `julianday(...) - julianday(...)` give days rather than years when you need completed years?
5. What does `AS MATERIALIZED` change about a CTE that is used twice?

<details class="answers">
<summary>Show answers</summary>

1. The inner query mentions `e.department` from the outer row, so the average is recomputed for each employee's department.
2. `RANK()` gives 4, because it skips 3 after the tie at 2. `DENSE_RANK()` gives 3, with no gap.
3. The function hides the column from the index, so the planner scans every row. A range on the raw column can search one slice of the index.
4. Days are not years, because leap years make the division by 365 drift. Compare the calendar parts of the two dates for completed years.
5. SQLite computes the CTE once and stores the result for the statement, so both references read the same stored rows instead of recomputing them.

</details>
