# Contacts

The `contacts` database (`Databases/contacts.yaml`) is one table of people. It shows text fields checked against
patterns, a date that fills itself in, and a yes/no field.

## Everyone

```sdb
db: contacts
sql: SELECT name, email, phone, postcode, favourite FROM people ORDER BY name
view: table
```

Try **Add row**, or edit a phone number in place:

- **phone** accepts a UK number (`020 7946 0018`, `07700 900123`) or an international one in the `+` form with no
  spaces (`+35315550142`). Anything else shows the field's own message: "Enter a UK number, or an international one
  starting with +".
- **postcode** accepts a UK postcode or a US ZIP code, in any case (`ignore_case: true`).
- **email** uses the `email` preset.
- **added** has `default: today`, so a new row's form starts with today's date. You can change it before saving.
- **favourite** is a tick box: tick it in the table and it saves at once.

## Favourites

The saved query `favourites` is a list.

```sdb
db: contacts
query: favourites
```

## Birthdays

Dates show in the format from the plugin's settings (*Date display format*).

```sdb
db: contacts
query: birthdays
view: list
```
