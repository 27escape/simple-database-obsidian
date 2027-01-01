# Tasks

Things to do, with a project, a due date and a priority, kept in the database `tasks`.

## Not done yet

Change a task's status to *Done* and it leaves this list.

```sdb
db: tasks
sql: |-
  SELECT * FROM tasks WHERE (tasks.status != 'Done' OR tasks.status IS NULL) ORDER BY tasks.due
view: table
```

## Done

```sdb
db: tasks
sql: |-
  SELECT * FROM tasks WHERE tasks.status = 'Done'
view: list
```

## Try this

- Delete a task from its **⋯** menu, then press **Undo**.
- Press **Insert into note** in the database's tab and make a list of the tasks whose priority is *High*.
