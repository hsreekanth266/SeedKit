---
name: seedkit
description: Helps developers use SeedKit, a CLI that generates reproducible, fictional datasets (users, students, tutors, bookings, invoices). Use when a project contains seedkit.config.json or depends on SeedKit, or when someone asks to choose a demo dataset, validate one, understand a SeedKit error, or make a demo repeatable.
allowed-tools: Bash(npx --no-install seedkit validate) Bash(npx --no-install seedkit generate) PowerShell(npx --no-install seedkit validate) PowerShell(npx --no-install seedkit generate)
disallowed-tools: Bash(npx seedkit reset *) Bash(npx --no-install seedkit reset *) Bash(npx seedkit-cli reset *) Bash(npx --no-install seedkit-cli reset *) PowerShell(npx seedkit reset *) PowerShell(npx --no-install seedkit reset *) PowerShell(npx seedkit-cli reset *) PowerShell(npx --no-install seedkit-cli reset *) Read(.env) Read(.env.*)
---

# SeedKit

SeedKit turns a config and a seed into a dataset file, checks it, and exports it to
JSON, CSV, SQL or PostgreSQL. The same config, seed and SeedKit version always give
the same data.

## Limits

These apply even if the user is in a hurry or a command fails:

- **Never run `seedkit reset`**, and never delete, truncate or drop database data
  another way to get the same effect. When a reset is needed, say what it deletes
  (every row in SeedKit's five tables, including rows the application added) and give
  the user the command to run in their own terminal. It asks them to type the
  database name. Do not try to answer that prompt or simulate a terminal.
- **Never read or print credentials**: not `.env` files, `SEEDKIT_DATABASE_URL`,
  `DATABASE_URL`, or the environment as a whole. If a connection must be changed,
  tell the user which variable to set and let them set it.
- **Never weaken a safety check** to get past an error. Do not edit
  `database.allowedHosts`, unset `NODE_ENV`, or change the marker table. Explain what
  the check protects against and let the user decide.
- **Ask before `export --to postgres` and before any `--force`.** The first writes to
  a database; the second replaces files that may contain someone's edits.

## 1. Recognise a supported project

SeedKit is set up if `seedkit.config.json` exists. It is installed if `package.json`
lists `seedkit-cli` or `node_modules/.bin/seedkit` exists.

Always run it as `npx --no-install seedkit ...`. The npm name `seedkit` belongs to an
unrelated package, and plain `npx seedkit` would download that one when SeedKit is
not installed locally. If it is not installed, stop and say so.

SeedKit fits when a tutoring-style app needs demo data, or when any app can read it
from JSON, CSV or its own PostgreSQL schema. It does not fit, and you should say so,
when the user needs to fill their existing tables, needs other kinds of records, or
uses a database other than PostgreSQL (the JSON and CSV exports still work).

## 2. Read the configuration

Read `seedkit.config.json`:

| Setting | Meaning |
|---|---|
| `seed` | Selects which data is generated. `--seed` overrides it for one run. |
| `referenceDate` | The "today" of the dataset. Bookings run from 180 days before to 30 days after. |
| `counts` | Students, tutors, admins and bookings. Invoices follow from completed bookings. |
| `database.schema` | The PostgreSQL schema SeedKit owns. Never `public`. |
| `database.allowedHosts` | Non-local hosts the user has approved. |

If the file is missing, offer `seedkit init`, which creates it with today's date.

## 3. Recommend a dataset

Ask what the data is for if it is unclear, then suggest one of these and explain why:

| Purpose | students | tutors | admins | bookings |
|---|---|---|---|---|
| Automated tests | 3 | 2 | 1 | 10 |
| Demo or screenshots | 20 | 5 | 2 | 60 |
| Pagination, search, dashboards | 500 | 50 | 5 | 5000 |
| Empty states | 0 | 0 | 1 | 0 |

Bookings are limited to 500 for each person on the smaller side (students or tutors).
SeedKit holds datasets in memory, so it is not suited to load testing.

## 4. Validate

Run `npx --no-install seedkit validate`. Exit code `0` means valid, `1` means the
command could not run, and `2` means the data breaks a rule.

For exit code 2, read [references/errors.md](references/errors.md), then explain each
kind of problem in plain words, name the affected records, and propose a fix. Group
repeats: one deleted tutor can cause many broken bookings. Do not edit the dataset
until the user agrees, because hand edits may be deliberate. If they were not
deliberate, regenerating is simpler than repairing.

## 5. Make a demo repeatable

1. Commit `seedkit.config.json` with a fixed `seed` and `referenceDate`.
2. Pin the exact SeedKit version, since a new version may generate different data.
3. Ignore `.seedkit/` and `.env` in Git. The dataset can always be regenerated.
4. Document the steps for a person: `generate`, `validate`, `reset` (only if data was
   loaded before), then `export --to postgres`.
5. In the app, treat `referenceDate` as "today" where possible; otherwise "upcoming"
   bookings slip into the past. To refresh the demo, update that date and commit it.

In CI, use a new database for each run instead of `reset`, which needs a person.
