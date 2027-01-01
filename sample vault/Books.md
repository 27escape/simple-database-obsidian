# Books

Books you own, are reading or want to read. Each part below shows the same database, `books`, in a different way. They
were all made with **Insert into note**.

## Reading now

```sdb
db: books
sql: |-
  SELECT * FROM books WHERE books.status = 'Reading' ORDER BY books.title
view: list
```

## Every book

Click a cell to change it. Change a book's status to *Reading* and it joins the list above.

```sdb
db: books
sql: |-
  SELECT * FROM books ORDER BY books.title
view: table
```

## Try this

- Press **Add row** and add a book of your own.
- In the **⋯** menu of the table, choose **Open database** to see it as a grid.
- In the grid, click the heading **Status**, choose **What it holds**, and add *Gave up* to the choices.
