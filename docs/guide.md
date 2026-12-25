# Guide

Start with the [quick start](../README.md#quick-start). This page goes on from there, with the same app.

- [Get the schema](#get-the-schema)
- [Write queries](#write-queries)
- [Pass values](#pass-values)
- [Read the result](#read-the-result)
- [Handle errors](#handle-errors)
- [Send a token](#send-a-token)
- [Test your app](#test-your-app)
- [Check in CI](#check-in-ci)

## Get the schema

`bloodgql` reads `schema.graphql`, in GraphQL's own schema language. It doesn't download it for you. Many
APIs publish theirs, such as [GitHub](https://docs.github.com/en/graphql/overview/public-schema).

You can use the whole schema, even a very large one: only the types that your queries use end up in your
code. You can also write down just the part that you need. The rest of this page uses this one:

```graphql
type Query {
  country(code: ID!): Country
  countries(filter: CountryFilterInput): [Country!]!
}

type Country {
  code: ID!
  name: String!
  capital: String
  languages: [Language!]!
}

type Language { name: String! }

input CountryFilterInput {
  code: StringQueryOperatorInput
  continent: StringQueryOperatorInput
}

input StringQueryOperatorInput {
  eq: String
  in: [String!]
}
```

## Write queries

Put them in `queries/`, in files that end in `.graphql`. A file can have several, and each needs a name:

```graphql
query Country($code: ID!) {
  country(code: $code) { ...Basics languages { name } }
}

query FindCountries($filter: CountryFilterInput) {
  found: countries(filter: $filter) { ...Basics }
}

fragment Basics on Country { code name capital }
```

- The name becomes a namespace: `FindCountries` is `app.gen.find_countries`. In it are `Variables`, `Data`
  and `send`.
- An alias, such as `found:`, names the field in your code.
- A fragment's fields become fields of the type that uses it. The fragment has to be in the same file.
- A mutation works in the same way as a query.

Run `bloodgql generate` after each change to a query or the schema. Commit `gen/` with your code.

## Pass values

What a query must have is a plain field. What it can do without is an `Option` that starts as `.None`, so
you can leave it out:

```blood
namespace app

pub fn in_europe() -> app.gen.find_countries.Variables {
    app.gen.find_countries.Variables {
        filter: .Some(app.gen.CountryFilterInput {
            continent: .Some(app.gen.StringQueryOperatorInput { eq: .Some("EU") }),
        }),
    }
}
```

This sends `{"filter":{"continent":{"eq":"EU"}}}`. What you leave out isn't sent, so the server uses its
default. You can't send `null` in its place yet.

Values always travel as GraphQL variables, apart from the text of the query. So text from your users is safe
to pass, whatever is in it.

## Read the result

`Option` is there wherever the schema allows null. `??` gives a value to use instead:

```blood
namespace app

pub fn summary(data: app.gen.country.Data) -> str {
    let .Some(c) = data.country else { return "no such country" }
    let languages = [l.name.clone() for l in c.languages]
    "${c.name} (${c.capital ?? "no capital"}): ${std.text.join(languages, ", ")}"
}
```

An enum gets one more case, `Unknown(str)`. If the server adds a value later, your app gets that and keeps
working:

```text
match pr.state {
    .Open => "open"
    .Closed | .Merged => "done"
    .Unknown(name) => name.clone()
}
```

## Handle errors

`send` returns a `Result`. Its error tells you which of four things went wrong:

```blood
namespace app

pub fn explain(e: bloodgql.client.Error<app.gen.country.Data>) -> str {
    match e {
        // No whole answer: no connection, a timeout, or an answer that broke off.
        .Network { detail } => "Check your connection. $detail"
        // The server refused. `body` is what it said.
        .Status { status: 401, .. } => "Your token isn't accepted."
        .Status { status, .. } => "The server answered with status $status."
        // Not JSON, or JSON that doesn't fit the schema.
        .InvalidJson { detail } => "The answer makes no sense. $detail"
        // GraphQL's own errors. The server may still have sent some of the data.
        .Graphql { errors, data, .. } => {
            let start = "The server reported ${errors.len()} errors"
            if data is .Some(d) { "$start, but also sent: ${summary(d)}" } else { start }
        }
    }
}
```

If you only want a line to show, use `e.describe()`.

`send` sends a request once. It doesn't try again, so a mutation doesn't happen twice, and it doesn't follow
redirects.

A server can put anything in a text, even codes that change your terminal. `describe` takes those out. For
other texts that you print, use `bloodgql.client.one_line(text)`. It also cuts them off after 200 characters.

## Send a token

Read it from an environment variable:

```blood
namespace app

pub fn github() -> bloodgql.client.Endpoint needs { std.sys.Env } fails { bloodgql.client.HeaderError } {
    bloodgql.client.Endpoint.new("https://api.github.com/graphql")
        .with_token_from("GITHUB_TOKEN")?
        .with_header("X-Request-Source", "my-app")?
}
```

This sends `Authorization: Bearer` and the token. If the variable isn't set, you get
`HeaderError.NoToken`. The token never appears in an error message, and an `Endpoint` can't be printed.

Don't put a token in your code, in a query or in `bloodgql.json`.

## Test your app

Give your code a pretend server with `http.Client.Stub`. The test then needs no network:

```blood
namespace app

test "shows a country" {
    provide { http.Client.Stub(.empty()) } {
        http.ClientStubCtrl.on_post("/", 200, r#"{"data":{"country":{"code":"IN","name":"India","capital":null,"languages":[{"name":"Hindi"}]}}}"#)
        let api = bloodgql.client.Endpoint.new("https://example.test/")
        let result = app.gen.country.send(api, app.gen.country.Variables { code: "IN" })
        assert result is .Ok(data) && summary(data) == "India (no capital): Hindi"
    }
}

test "explains a refused token" {
    provide { http.Client.Stub(.empty()) } {
        http.ClientStubCtrl.on_post("/", 401, "")
        let api = bloodgql.client.Endpoint.new("https://example.test/")
        let result = app.gen.country.send(api, app.gen.country.Variables { code: "IN" })
        assert result is .Err(e) && explain(e) == "Your token isn't accepted."
    }
}
```

`http.Client.Host`, the real client, refuses addresses that start with `http://` and addresses on your own
machine. To use a server that runs locally, provide `http.Client.Reactor` with `allow_http` and
`allow_private_ips`, as [sample/server_tests.blood](../sample/server_tests.blood) does.

## Check in CI

```sh
bloodgql check
```

It writes nothing. It fails if a query is wrong, or if someone changed a query or the schema and forgot to
run `bloodgql generate`.
