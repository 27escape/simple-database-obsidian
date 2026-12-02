# Recipes

The `recipes` database (`Databases/recipes.yaml`) is one table whose key is text, not a number: each recipe is known
by its `slug`, such as `apple-crumble`. It also shows numbers with limits and cards with pictures.

## The menu, as cards

The saved view `menu` shows the picture first, at medium size.

```sdb
db: recipes
sql: SELECT picture, title, course, serves, minutes FROM recipes ORDER BY title
layout: menu
```

Five pictures are drawings kept in the vault (`Attachments/recipes/`). The Victoria sponge is a photo loaded from the
web, to show a picture given as an `https` address. If the photo can't load (no connection, or *Block images from the
web* turned on in the settings), its card shows a placeholder saying why.

Photo: "Victoria sponge cake" by Gaetan Lee, from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Victoria_sponge_cake.jpg),
licensed [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

## A text key

Open a recipe's form from its `⋯` menu in the table below (tapping a cell edits just that cell). The `slug` must be lower-case letters,
digits and hyphens, and no two recipes can share one. **serves** must be from 1 to 12, and a new recipe starts at 4.

```sdb
db: recipes
sql: SELECT slug, title, serves, minutes, vegetarian FROM recipes ORDER BY slug
view: table
```

## Vegetarian mains, with a parameter

The saved query `vegetarian_by_course` takes the course as a parameter. Change `main` to `pudding` or `starter`.

```sdb
db: recipes
query: vegetarian_by_course
params:
  course: main
```

## Quick ones

```sdb
db: recipes
query: quick
view: list
```
