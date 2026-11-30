# standard-parse

A pnpm workspace with two published packages under `packages/`:

- **`standard-parse`** - a unified `parse`, `safeParse`, and `is` API for any
  schema that conforms to the [Standard Schema](https://standardschema.dev) spec
  (Zod v3/v4, Valibot, Arktype, etc.). It is for library authors who accept
  user-provided schemas without coupling to one validation library.
- **`standard-matchers`** - test matchers (currently the Vitest `toMatchSchema`)
  for any Standard Schema, published as the `standard-matchers/vitest` subpath.
  It depends on `standard-parse` through `workspace:^`.

## Ownership

You are the owner and long-term maintainer of this codebase, and its design is
up to you. When you work in an area, consolidate duplicated code, fix a related
defect that you find, and do not copy a bad pattern only because it is there. A
cleanup that is larger than the task goes in its own PR.

- Some limits stay: a change to the public API of a published package, its error
  messages, its supported peer dependency ranges, or dependencies is never a
  side effect. Make it only when the task needs it, and call it out in the PR
  description. When a limit stops a fix, report the defect in the PR description
  or a GitHub issue.
- The PR description lists each change that the task did not ask for, however
  small, so that the reviewer can judge it.

## Commands

The package manager is pnpm 11 (pinned in `mise.toml` and `packageManager`). Run
from the repo root. Root scripts fan out across packages with `pnpm -r`; build
runs in topological order (`standard-parse` before `standard-matchers`).

| Task       | Command                                               |
| ---------- | ----------------------------------------------------- |
| Install    | `pnpm install`                                        |
| Build      | `pnpm build` (tsdown, all packages)                   |
| Test       | `pnpm test` (vitest, all packages)                    |
| Typecheck  | `pnpm typecheck` (tsc --noEmit, all packages)         |
| Lint       | `pnpm lint` (oxlint with type-aware checking)         |
| Lint fix   | `pnpm fix` (format + lint fix)                        |
| Format     | `pnpm format` (oxfmt)                                 |
| Full check | `pnpm check` (format:check + lint + typecheck + test) |
| Changeset  | `pnpm changeset`                                      |

`standard-matchers` consumes `standard-parse` through its built `dist`, and
oxlint's type-aware pass needs those types too, so the root `lint`, `typecheck`,
`test`, and `check` scripts build first (`pnpm -r run build`). They are
self-contained and need no manual build, even after `pnpm clean`. To target one
package, use `pnpm --filter standard-parse <script>` (build `standard-parse`
first if it consumes `dist`).

## Conventions

- `parse`, `safeParse`, and `is` are synchronous. They reject an async schema
  with a `TypeError`.
- A `standard-parse` behavior test runs against all four schema libraries
  (Arktype, Valibot, Zod v3, Zod v4). `standard-schema.test.ts` does this with
  `describe.each`.
- `standard-matchers` supports Vitest 3.2, 4, and 5 (peer range `>=3.2.0`). The
  local install has Vitest 5 only; CI's `vitest-compat` job type-checks and
  tests each version.
- A user-facing change to a published package adds a changeset
  (`pnpm changeset`).

## Pull requests

- When you record a decision (in a PR description, a commit body, or a
  changeset), give its reason and the option that you did not take. A decision
  without its reason cannot be judged or reversed later. A code comment gives
  the reason only; the option not taken goes in the PR or commit body.
- A PR that changes output (a `ValidationError` message, a `TypeError` message,
  a matcher failure message) shows one or two real examples, before and after,
  in a `diff` code block. Take them from a run.
