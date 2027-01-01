# Expenses

What you spent, when and on what, kept in the database `expenses`.

## The latest first

```sdb
db: expenses
sql: |-
  SELECT * FROM expenses ORDER BY expenses.date DESC
view: table
```

## Everything over 50

```sdb
db: expenses
sql: |-
  SELECT * FROM expenses WHERE expenses.amount >= 50 ORDER BY expenses.amount DESC
view: cards
```

## Try this

- Add an expense and type `lots` as the amount: it says what is wrong, and isn't saved until you put it right.
- In the **⋯** menu of the table, choose **Export CSV**, and open the file in a spreadsheet.
- To start a database from a spreadsheet of your own, save it as CSV in this vault, then run **New database** and choose
  **Start from a CSV file**.
