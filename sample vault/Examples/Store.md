# Store

`Databases/store.sdb` and `Databases/music.sdb` are a trimmed copy of **Chinook**, a sample database of a music
shop: 8 employees, 59 customers, 412 invoices, and 498 tracks on 40 albums by 25 artists. They show Simple DB with
more rows and more links than the hand-made databases. Chinook is MIT licensed: see `LICENSE-chinook.md` beside them.
The files are made by `tools/chinook/convert.mjs` in the plugin's repository.

## A chain of links: invoice → customer → employee

Each invoice points at a customer, and each customer at the employee who looks after them.

```sdb
db: store
sql: >
  SELECT i.invoice_date, c.last_name AS customer, e.last_name AS rep, i.total
  FROM invoices AS i
  JOIN customers AS c ON i.customer_id = c.id
  JOIN employees AS e ON c.support_rep_id = e.id
  ORDER BY i.invoice_date DESC
  LIMIT 20
view: table
```

## Totals with aggregates

`COUNT(*)`, `SUM`, `AVG`, `MIN` and `MAX` give one row over every invoice that passes `WHERE`. There is no `GROUP BY`,
so an aggregate can't sit beside a plain field.

```sdb
db: store
sql: >
  SELECT COUNT(*) AS invoices, SUM(total) AS takings, AVG(total) AS average,
    MIN(invoice_date) AS first, MAX(invoice_date) AS latest
  FROM invoices
view: table
```

## Invoices for one country

The saved query `invoices_by_country` takes the country as a parameter. Try `Brazil`, `Germany` or `United Kingdom`.

```sdb
db: store
query: invoices_by_country
params:
  country: United Kingdom
```

## Who reports to whom

`reports_to` points from one employee to another in the same table.

```sdb
db: store
sql: >
  SELECT e.first_name, e.last_name, e.title, m.last_name AS manager
  FROM employees AS e LEFT JOIN employees AS m ON e.reports_to = m.id
  ORDER BY e.id
view: table
```

## Every track, a page at a time

498 rows are shown a page at a time (the *Rows per page* setting); sort by tapping a header. Each track's
`playlists` is a tags field built from Chinook's playlists.

```sdb
db: music
sql: >
  SELECT t.name, al.title AS album, t.media_type, t.milliseconds, t.unit_price, t.playlists
  FROM tracks AS t JOIN albums AS al ON t.album_id = al.id
view: table
```

## Tracks by one artist

```sdb
db: music
query: tracks_by_artist
params:
  artist: AC/DC
```

## Albums by artist, as a template

```sdb
db: music
query: albums_with_artists
view: template
template_before: |
  | Album | Artist |
  | --- | --- |
template: "| {{title}} | {{artist}} |"
template_after: |

  *{{count}} albums*
```
