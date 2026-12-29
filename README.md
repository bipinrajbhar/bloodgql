# bloodgql

[![BloodPkg](https://bloodpkg.org/badge/bipinrajbhar/bloodgql.svg)](https://bloodpkg.org/pkg/bipinrajbhar/bloodgql/)

A typed GraphQL client generator for [Blood](https://blood-lang.org).

**[Website](https://bipinrajbhar.github.io/bloodgql/)** · [Guide](https://bipinrajbhar.github.io/bloodgql/guide.html) · [Reference](https://bipinrajbhar.github.io/bloodgql/reference.html)

You write queries in `.graphql` files. `bloodgql` checks them against the API's schema, then writes Blood
types and one function for each query. If a field or an argument is wrong, you find out when you generate
the code and not when your app runs.

> [!WARNING]
> **Don't use this in production.** Blood is pre-alpha and changes often. Its TLS and cryptography are
> unaudited, so a token or data that you send could be exposed. Use a token with as little access as
> possible.

It works with Blood 0.0.23. The [changelog](CHANGELOG.md) lists what each version brings.

## What it looks like

A query, in `queries/country.graphql`:

```graphql
query Country($code: ID!) {
  country(code: $code) {
    name
    capital
    languages { name }
  }
}
```

A part of what `bloodgql generate` makes of it. The types have the fields that you asked for and no others,
and what can be null is an `Option`:

```text
pub struct Country {
    pub name: str,
    pub capital: Option<str>,
    pub languages: Vec<CountryLanguages>,
}
```

If you write `captial` instead:

```text
error: Country has no field `captial`
  queries/country.graphql:4:5
  did you mean `capital`?

No files were changed.
```

## Quick start

This makes a small app that asks a public API about a country. It needs no token.

**1. Build the tool.** You need [Blood](https://blood-lang.org) 0.0.23 and Git.

```sh
git clone --branch v0.1.0 https://github.com/bipinrajbhar/bloodgql.git
cd bloodgql
blood pkg fetch
blood build cli -o build/bloodgql
```

Put `build/bloodgql` in a folder on your `PATH`, or use its full path below.

**2. Make a new folder** with these four files.

`package.blood`:

```blood
Package {
    name: "app"
    toolchain: "0.0.23"
    entry: "app.main"
    deps: [
        Dep {
            name: "bloodgql.client"
            source: .Git {
                url: "https://github.com/bipinrajbhar/bloodgql.git"
                tag: "v0.1.0"
                path: "client"
            }
            caps: [.Clock, .Env, .Fs, .Net, .Process, .Random, .Scheduler]
        }
        Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    ]
    grants: [
        Grant { via: ["http", "schedule"], caps: [.Clock] }
        Grant { via: ["http", "tls"], caps: [.Fs] }
        Grant { via: ["http", "tls.io"], caps: [.Fs, .Net] }
    ]
}
```

`schema.graphql`, with the part of the API's schema that we use:

```graphql
type Query { country(code: ID!): Country }
type Country { name: String!, capital: String, languages: [Language!]! }
type Language { name: String! }
```

`queries/country.graphql`, with the query from above.

`main.blood`:

```blood
namespace app

pub fn main() fails { std.sys.IoError } {
    provide { http.Client.Host } {
        let api = bloodgql.client.Endpoint.new("https://countries.trevorblades.com/")
        match move app.gen.country.send(api, app.gen.country.Variables { code: "IN" }) {
            .Ok(data) => {
                let .Some(country) = data.country else {
                    std.sys.Stdio.eprintln("no such country")
                    return
                }
                std.sys.Stdio.write_out("${country.name}: ${country.capital ?? "no capital"}\n")?
            }
            .Err(e) => std.sys.Stdio.eprintln(e.describe())
        }
    }
}
```

**3. Generate the code and run the app.**

```sh
bloodgql generate
blood pkg lock
blood run
```

It prints `India: New Delhi`.

### Add it to an app you already have

Copy the `Dep` for `bloodgql.client` into your `package.blood`, and the `http` lines and `grants` too if
you don't have them. They're needed because the client uses Blood's `http` package, which reads
certificates and opens connections.

To use the generator itself as a library:

```sh
blood pkg add github:bipinrajbhar/bloodgql@v0.1.0 --path bloodgql
```

## Learn more

- [Guide](docs/guide.md): schemas, variables, errors, tokens, tests and CI.
- [Reference](docs/reference.md): commands, settings, types, names, and what isn't supported yet.
- [Demo](demo): a program that lists a GitHub repository's open pull requests.

## Demo

In the `bloodgql` folder:

```sh
blood build demo -o build/open-prs
GITHUB_TOKEN="$(gh auth token)" ./build/open-prs anomalyco/blood
```

This takes the token from the [GitHub CLI](https://cli.github.com). For public repositories, a token
without any permissions is enough and safer.

## Work on bloodgql

`blood check` and `blood test` cover everything. The tests need no network and no token.

| Folder | What's in it |
|---|---|
| `bloodgql` | Reads the schema, checks the queries, writes the code |
| `cli` | The `generate` and `check` commands |
| `client` | The library that the generated code uses |
| `sample` | Saved output that the tests compare, compile and run against a local server |
| `demo` | The pull request list |
| `website` | The website. `node website/build.mjs` makes it from this page and `docs` |

After a change to what's generated, run `../build/bloodgql generate` in `sample` and in `demo`, and look at
the difference.

## Licence

[MIT](LICENSE). It uses [graphql.blood](https://github.com/cjanietz/graphql.blood) (MIT) to read GraphQL.
Rust's [graphql_client](https://github.com/graphql-rust/graphql-client) and
[cynic](https://github.com/obmarg/cynic) gave ideas, but no code.
