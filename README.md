# SeedKit

A command-line tool that generates fake but believable data for web app development.
Give it a seed and you get the same users, students, tutors, bookings and invoices
every time, as JSON, CSV, SQL or rows in PostgreSQL.

The npm package is `seedkit-cli`. The one called `seedkit` is somebody else's project.

## Getting started

You need Node.js 22.13 or later.

```sh
npm install --save-dev seedkit-cli
npx seedkit init
npx seedkit generate --seed 42
npx seedkit validate
npx seedkit export --to csv
```

`init` creates `seedkit.config.json`, where you set the seed, the date the data treats
as today, and how many of each record you want. Commit it and everyone on the team
gets the same data.

`generate` writes `.seedkit/dataset.json`. `validate` checks that file and lists
anything wrong with it. `export` writes to `.seedkit/export/` as `json`, `csv` or
`sql`.

Commands exit with 0 on success, 1 if they couldn't run and 2 if the dataset is
invalid.

## PostgreSQL

Add `SEEDKIT_DATABASE_URL` to your `.env` file, pointing at a development database you
don't mind losing:

```
SEEDKIT_DATABASE_URL=postgres://postgres:postgres@localhost:5432/seedkit_dev
```

Then:

```sh
npx seedkit export --to postgres
npx seedkit reset --dry-run
npx seedkit reset
```

SeedKit creates its own schema, called `seedkit`, and leaves your other tables alone.
`reset` empties the SeedKit tables, and asks you to type the database name first.

If the database isn't on your machine, add its host to `database.allowedHosts` in the
config.

## Claude skill

To use the skill, copy `node_modules/seedkit-cli/skills/seedkit` into
`.claude/skills/` in your project. It
helps pick a dataset, runs validation and explains errors.

It's told not to reset databases or read credentials, but that only holds while the
skill is active. To block both permanently, add this to `.claude/settings.json`:

```json
{
  "permissions": {
    "deny": [
      "Bash(npx seedkit reset *)",
      "Bash(npx --no-install seedkit reset *)",
      "Bash(npx seedkit-cli reset *)",
      "Bash(npx --no-install seedkit-cli reset *)",
      "PowerShell(npx seedkit reset *)",
      "PowerShell(npx --no-install seedkit reset *)",
      "PowerShell(npx seedkit-cli reset *)",
      "PowerShell(npx --no-install seedkit-cli reset *)",
      "Read(./.env)",
      "Read(./.env.*)"
    ]
  }
}
```

These rules match the text of a command, so they can be worded around. `reset` also
refuses to run without an interactive terminal.

## Development

```sh
npm install
npm test
npm run typecheck
npm run build
npm run seedkit -- generate
```

Use `npm test` instead of calling Vitest directly. On Windows, Vitest breaks if the
folder was opened as `c:\` and not `C:\`, and the test script corrects that. The tests
use PGlite, so you don't need a database server.

There's more in [docs/architecture.md](docs/architecture.md) and
[docs/validation.md](docs/validation.md).

## License

[MIT](LICENSE)
