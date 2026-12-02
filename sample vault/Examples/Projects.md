# Projects

The `projects` database (`Databases/projects.yaml`) has four tables that point at each other: projects, their tasks,
tags, and `task_tags`, which links tasks to tags. It shows the joins a real to-do list needs.

## Projects

`started` is a date and time, filled with the current moment when you add a project (`default: now`). `areas` is a
multichoice: tick any of its options in the form.

```sdb
db: projects
sql: SELECT name, status, started, areas FROM projects ORDER BY started
view: table
```

## Tasks with their tags: a many-to-many join

A task can have several tags and a tag can be on several tasks, so neither table can hold the link. Each row of
`task_tags` is one task–tag pair, and the query joins through it.

```sdb
db: projects
query: tasks_with_tags
```

To tag a task, add a row to `task_tags` (its **Add row** button) and pick the task and the tag.

```sdb
db: projects
sql: >
  SELECT tt.task_id, tt.tag_id
  FROM task_tags AS tt
view: table
```

## Projects with no tasks: a LEFT JOIN

A LEFT JOIN keeps every project, even one with no tasks; `WHERE t.id IS NULL` then keeps only those.

```sdb
db: projects
query: projects_without_tasks
```

## Subtasks: a table that points at itself

A task's `parent_id` points at another task in the same table. Joining `tasks` to itself, under two names, shows
each subtask beside its parent.

```sdb
db: projects
sql: >
  SELECT s.title, p.title AS parent, s.done
  FROM tasks AS s JOIN tasks AS p ON s.parent_id = p.id
  ORDER BY p.title, s.title
view: table
```

## A checklist

A template turns the tasks into a checklist, with an edit button on each line.

```sdb
db: projects
sql: >
  SELECT t.title, t.done, t.due, p.name AS project
  FROM tasks AS t JOIN projects AS p ON t.project_id = p.id
  WHERE t.parent_id IS NULL
  ORDER BY p.name, t.id
view: template
template: "- {{#if done}}✅{{/if}}{{#if due}}📅 {{due}} · {{/if}}**{{title}}** ({{project}}) {{edit}}"
template_empty: Nothing to do.
```
