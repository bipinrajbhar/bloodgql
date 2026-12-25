This is a Blood workspace (`workspace.blood`, with a `package.blood` in each folder).
Run `blood guide` for syntax, `blood guide std` for the standard library, and `blood guide list` for all topics.
Run `blood pkg fetch` once after cloning. Run `blood check`, `blood lint` and `blood test` after edits. The tests need no network and no token.

- `bloodgql` checks the queries and writes the code. `client` is the library that the generated code uses.
- Never edit files in a `gen/` folder. After a change to what's generated, build the tool with
  `blood build cli -o build/bloodgql`, run `../build/bloodgql generate` in `sample` and in `demo`, and look at the difference.
- `bloodgql` must never write code that it isn't sure of. What it can't do yet is an error that says so.
- Never print, log or save a token.
- When something changes for users, update `README.md`, `docs/` and `CHANGELOG.md`.
