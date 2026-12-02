# Images

`books.cover` in `library.yaml` is an `image` field. Each value is a link to a file in the vault, such as
`[[Attachments/covers/earthsea.svg]]`. *Normal People* points at a cover that doesn't exist, to show the placeholder:
hover over it to see why.

Tables show small thumbnails:

```sdb
db: library
sql: SELECT title, year, cover FROM books ORDER BY year
```

Cards show large images:

```sdb
db: library
sql: SELECT title, status, cover FROM books ORDER BY year
view: cards
```

`image_size` sets the size: `small`, `medium`, `large`, or a height in pixels:

```sdb
db: library
sql: SELECT title, cover FROM books ORDER BY title
view: list
image_size: 80
```

In a template, `{{cover}}` is the image and `{{cover.text}}` the stored link:

```sdb
db: library
sql: SELECT title, cover FROM books WHERE cover IS NOT NULL ORDER BY year
view: template
template: |
  {{cover}}
  **{{title}}**: `{{cover.text}}`
```

## Choosing an image

Tap a cover in the table above: the row form opens. **Choose…** lists every png, jpg, gif, webp and svg file in the
vault, and the preview under the box says what is wrong when an image can't show.

## Images from the web

A cover can also be an https URL. By default it is fetched and shown live; nothing is written to the vault. Three
settings (Settings → Simple DB) change that:

- **Block images from the web**: shows a placeholder instead of fetching any URL, because each fetch tells that
  website when the note is opened.
- **Download and store images from URLs**: after a row with a web image is saved, the image is saved into the
  attachments folder as `library-books-<id>-cover.<type>` and the field becomes a link to that file, so it works
  offline and on a phone. If the download fails, the URL is kept and a notice says why.
- **Attachments folder for stored images**: where those files go; empty means Obsidian's own attachment folder.

**Download web images** in the command palette does the same for every web image already in a database.

This sample has no web images, so opening it never contacts a website. To try it, edit a book's cover to the https
address of an image.
