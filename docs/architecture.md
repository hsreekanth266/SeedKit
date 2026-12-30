# Architecture

`generate` builds a dataset and saves it as a JSON file. Everything else reads that
file. Only `export --to postgres` and `reset` connect to a database.

Datasets are held in memory, which is fine for demo data and wrong for load testing.

## Layout

```
src/
  domain/       schemas and types
  generators/   creates records from a seed
  validation/   checks a dataset
  config/       parses seedkit.config.json
  export/       CSV and SQL output
  db/           connecting, loading, reset
  cli/          commands, files, prompts
```

`domain` imports nothing from the other folders. `generators` and `validation` only
import `domain`, so they can't reach the database. `test/architecture.test.ts` fails if
that changes.

## Data model

Every student and tutor has a user account plus a profile. Admins only have the
account. A booking joins a student profile and a tutor profile, and a completed booking
gets one invoice. Money is in cents and times are UTC.

The Zod schemas in `domain` are the only definition of a record. The TypeScript types
come from them.

## Reproducible output

Each record has its own random stream, seeded from a hash of the seed, the record type
and its index. With one shared stream, a new field on users would change every booking.
This way changes stay local, and raising the student count keeps the students you
already had. Bookings do change, because they pick from everyone available.

The streams use 128 bits of the hash. A 32-bit seed would start giving two records the
same ID at around 77,000 records.

Nothing in the generators reads the clock. Dates are relative to `referenceDate` in the
config.

Faker's word lists can change between releases, so its version is pinned and a test
compares the output with a known hash. If that hash changes, users get different data
for the same seed, so it belongs in the release notes.

## Database safety

SeedKit reads `SEEDKIT_DATABASE_URL` and ignores `DATABASE_URL`, which often points
somewhere important. It won't connect when `NODE_ENV` is `production`, or to a host that
is neither local nor in `allowedHosts`. The host is taken from the `pg` client and not
from the URL, because `postgres://localhost/app?host=db.example.com` connects to
`db.example.com`.

Tables go in their own schema with a marker table. If the schema exists without the
marker, SeedKit assumes it belongs to someone else and stops. That is also why
`CREATE SCHEMA` has no `IF NOT EXISTS`. Loading into tables that already have rows is
refused.

`reset` truncates five named tables in a transaction. It doesn't use `CASCADE`, so it
fails if your own tables reference them. Someone has to type the database name at a
terminal. There is no flag to skip that, which means CI should create a new database
for each run.

The schema name goes straight into SQL, so the config only accepts plain identifiers.

`generate` replaces its own output freely but won't overwrite a file that was edited by
hand unless you pass `--force`. It can tell from a checksum in the file.

## Known limits

- A local port can be a tunnel to a production server, and SeedKit can't tell. The
  marker table and the typed confirmation limit the damage to SeedKit's own tables.
- `reset` also removes rows your app added to those tables.
- Made-up names can match real people. Emails use `example.com`, which is reserved and
  can't receive mail.
- Only tutoring data is supported, and it can't be loaded into your existing tables.
- `db/` and the SQL export are written for PostgreSQL.
- The npm package `seedkit` is unrelated. Outside a project with SeedKit installed, use
  `npx seedkit-cli`.
