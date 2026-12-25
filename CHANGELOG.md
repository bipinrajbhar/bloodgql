# Changelog

Versions are Git tags. Until 1.0, any new version can break code that uses an older one.

## 0.1.0

The first version. It needs Blood 0.0.23.

- `bloodgql generate` checks queries and mutations against a schema, and writes Blood types and one function
  for each. `bloodgql check` does the same checks for CI and writes nothing.
- Variables, aliases, lists, enums, input types, named fragments and custom scalars.
- Mistakes are shown with the file, line and column, and often with a suggestion.
- `bloodgql.client` sends the operations. It keeps network, status, JSON and GraphQL errors apart, and keeps
  the data that comes with GraphQL errors.

Interfaces, unions, inline fragments and subscriptions give a "not supported yet" error.
