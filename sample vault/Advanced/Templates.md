# Templates

The template view writes Markdown from a template, once per row. Values are escaped, so a title can never break the
layout.

## One section per book

```sdb
db: library
query: books_with_authors
view: template
template: |
  ### {{title}} ({{year}})
  By {{author}}. Status: **{{status}}**
  {{#if rating}}Rating: {{rating}}/5{{/if}}
```

## A Markdown table built from a template

`template_before` and `template_after` are written once, around the rows. `{{count}}` is the number of rows.

```sdb
db: library
query: books_with_authors
view: template
template_before: |
  | Title | Author | Year |
  | --- | --- | --- |
template: "| {{title}} | {{author}} | {{year}} |"
template_after: |

  *{{count}} books*
```

## A template kept in its own note

The template lives in [[Book row]], so several notes can share it.

```sdb
db: library
sql: SELECT title, year, rating FROM books ORDER BY year
view: template
template_file: "[[Book row]]"
```
