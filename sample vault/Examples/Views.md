# Views

Each block below runs a query on the `library` database (`Databases/library.yaml`) and shows the result. The bar at
the top of each block switches between table, list, cards and template; your choice is written into the block as
`view:`. Editing rows from a view comes in a later version.

## Cards: a saved query in its own view

The saved query `unread_books` says `view: cards`, so it shows as cards without saying so here.

```sdb
db: library
query: unread_books
```

## Table: a join with a parameter

Books by British authors. `:country` is filled from `params`.

```sdb
db: library
sql: >
  SELECT b.title, a.name AS author, b.year
  FROM books AS b JOIN authors AS a ON b.author_id = a.id
  WHERE a.country = :country
  ORDER BY b.year
params:
  country: UK
view: table
```

## List: a title and two more fields

```sdb
db: library
sql: SELECT title, year, status FROM books ORDER BY year
view: list
```

## A saved layout

The file's saved view `reading_list` picks the fields and sorts by year, newest first.

```sdb
db: library
sql: >
  SELECT b.title, a.name AS author, b.status, b.rating, b.year
  FROM books AS b JOIN authors AS a ON b.author_id = a.id
layout: reading_list
```

## A saved query with a parameter

```sdb
db: library
query: by_author
params:
  author: "%Le Guin%"
view: list
```
