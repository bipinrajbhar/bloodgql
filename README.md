# bloodgql

A typed GraphQL client generator for [Blood](https://github.com/anomalyco/blood).

You write queries in `.graphql` files. `bloodgql` checks them against the API's schema and writes Blood
types and one function for each operation. A wrong field or argument is an error when you generate the
code, not when your app runs.

> [!WARNING]
> **Don't use this in production.** Blood is pre-alpha and changes often. Its TLS and cryptography are
> unaudited, so a token or data that you send could be exposed. Use a token with as little access as
> possible.

It works with Blood 0.0.23.

## Example

`queries/open_prs.graphql`:

```graphql
query OpenPrs($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequests(states: OPEN, first: 3) {
      nodes { number title }
    }
  }
}
```

If you write `titel` instead of `title`:

```
error: PullRequest has no field `titel`
  queries/open_prs.graphql:4:22
  did you mean `title`?

No files were changed.
```

## Build it

In this folder:

```sh
blood build cli -o build/bloodgql
```

If the linker on a Mac fails with a `tapi error` about `MacOSX27.0.sdk`, point it at an older SDK first:
`export SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk`.

## Use it

1. Put these files in your package's folder:

   ```
   package.blood
   schema.graphql      the API's schema
   queries/*.graphql   your queries
   bloodgql.json       optional, see below
   ```

2. Copy the `client` folder from here into your workspace. It's the small library that the generated code
   uses. `workspace.blood` next to it:

   ```blood
   Workspace {
       members: ["app", "client"]
       toolchain: "0.0.23"
       grants: [
           Grant { via: ["http", "schedule"], caps: [.Clock] }
           Grant { via: ["http", "tls"], caps: [.Fs] }
           Grant { via: ["http", "tls.io"], caps: [.Fs, .Net] }
       ]
   }
   ```

   `app/package.blood`:

   ```blood
   Package {
       name: "app"
       entry: "app.main"
       deps: [
           Dep { name: "bloodgql.client", caps: [.Clock, .Env, .Fs, .Net, .Process, .Random, .Scheduler] }
           Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
       ]
   }
   ```

   Then run `blood pkg lock`.

3. In your package's folder, run one of these:

   - `bloodgql generate` writes the code to `gen/`. If anything is wrong, it changes no files.
   - `bloodgql check` writes nothing. It fails if a query is wrong or a file is out of date, so it's the
     one for CI.

4. Call the function. For a package named `app`, the query `OpenPrs` is in `app.gen.open_prs`:

   ```blood
   namespace app

   pub fn main() fails { std.sys.IoError, bloodgql.client.HeaderError } {
       provide { http.Client.Host } {
           let to = bloodgql.client.Endpoint.new("https://api.github.com/graphql").with_token_from("GITHUB_TOKEN")?
           match move app.gen.open_prs.send(to, app.gen.open_prs.Variables { owner: "anomalyco", repo: "blood" }) {
               .Ok(data) => std.sys.Stdio.write_out("${std.json.encode(data)}\n")?
               .Err(e) => std.sys.Stdio.eprintln(e.describe())
           }
       }
   }
   ```

Commit `gen/`. The same input always gives the same files, and `bloodgql` never changes or removes a file
in it that it didn't write.

## Errors

`send` returns `Result<Data, bloodgql.client.Error<Data>>`:

| Error | When |
|---|---|
| `Network` | No whole answer came: no connection, a timeout, or an answer that broke off. |
| `Status` | The status isn't 2xx. `body` has what the server said. |
| `InvalidJson` | The answer isn't JSON, isn't a GraphQL answer, or doesn't fit the schema. |
| `Graphql` | The server reported `errors`. `data` has what it sent with them. |

Redirects aren't followed and nothing is sent again after a failure.

## Types

| GraphQL | Blood |
|---|---|
| `Int`, `Float`, `Boolean` | `i32`, `f64`, `bool` |
| `String`, `ID` | `str` |
| A type that can be null | `Option<..>` |
| A list | `Vec<..>` |
| An enum | An enum, with `Unknown(str)` for values that the server adds later |
| A custom scalar | `std.json.Value`, or the type you give it |

Give custom scalars a type in `bloodgql.json`. You can also change the namespace of the generated code:

```json
{"namespace": "app.gen", "scalars": {"DateTime": "str"}}
```

## Tokens

Keep tokens in environment variables and read them with `with_token_from`. `bloodgql` never writes a token
to a file, prints it, or puts it in an error message. Values from your users go into `Variables`, never into
the text of a query.

## What it can't do

These give a clear "not supported yet" error: inline fragments, unions, interfaces, subscriptions, `@skip`
and `@include`.

Also:

- Every operation needs a name, and a fragment has to be in the same file as the query that uses it.
- You can leave out an optional value, but you can't send `null` for it.
- For a `@oneOf` input, nothing stops you from setting two fields. The server refuses it.
- There's no caching, file upload or schema download.

## Demo

`demo/` lists the open pull requests of a repository on GitHub:

```sh
blood build demo -o build/open-prs
GITHUB_TOKEN="$(gh auth token)" ./build/open-prs anomalyco/blood
```

This takes the token from the [GitHub CLI](https://cli.github.com). For public repositories, a token
without any permissions is enough and safer.

## Work on it

```sh
blood check
blood test
```

The tests need no network and no token.

| Folder | What's in it |
|---|---|
| `bloodgql` | Reads the schema, checks the queries, writes the code |
| `cli` | The `generate` and `check` commands |
| `client` | What the generated code needs when it runs |
| `sample` | Saved output that the tests compare, compile and run against a local server |
| `demo` | The pull request list |

## Licence

[MIT](LICENSE). It uses [graphql.blood](https://github.com/cjanietz/graphql.blood) (MIT) to read GraphQL.
Rust's [graphql_client](https://github.com/graphql-rust/graphql-client) and
[cynic](https://github.com/obmarg/cynic) gave ideas, but no code.
