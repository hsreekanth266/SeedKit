# SeedKit errors

## Validation problems (exit code 2)

Each problem has a code, a path such as `bookings[3].tutorId` (positions start at 0),
and a message.

| Code | Meaning | Usual fix |
|---|---|---|
| `INVALID_DATASET` | A collection is missing or is not a list of records | Regenerate |
| `MISSING_FIELD` | A required field is absent. `paidAt` must be present even when null | Add the field |
| `INVALID_FIELD` | Wrong type, empty text, or a value outside the allowed set | Correct the value |
| `UNKNOWN_FIELD` | A field SeedKit does not know, often a typo | Rename or remove it |
| `DUPLICATE_ID` | Two records in one collection share an ID | Give one a new UUID and update references to it |
| `DUPLICATE_VALUE` | A repeated email or invoice number, a second profile for a user, or a second invoice for a booking | Change or remove one |
| `BROKEN_REFERENCE` | A record points to one that does not exist | Restore the target, or remove the record |
| `ROLE_MISMATCH` | A student or tutor profile belongs to a user with another role | Correct the role or `userId` |
| `REAL_EMAIL_DOMAIN` | An address that could reach a real person | Use `example.com` |
| `INVALID_TIME_ORDER` | A booking ends before it starts, or an invoice is due before it was issued | Correct the times |
| `PAYMENT_MISMATCH` | `paidAt` contradicts the invoice status | Set `paidAt` only when the status is `paid` |

## Commands that cannot run (exit code 1)

| Message contains | Meaning | What to tell the user |
|---|---|---|
| `Set SEEDKIT_DATABASE_URL` | No database configured. `DATABASE_URL` is ignored on purpose | Set the variable to a disposable development database |
| `because it is not local` | The host is not approved | Check that it really is disposable before adding it to `allowedHosts` |
| `NODE_ENV is production` | Database commands never run in production | Use a development environment |
| `was not created by SeedKit` | The schema belongs to something else | Choose another `database.schema` |
| `already contains ... rows` | Data was loaded before | They can run `seedkit reset` themselves |
| `needs a person at an interactive terminal` | Reset was run by a script or agent | They must run it in their own terminal |
| `cannot truncate` | Another table references SeedKit's tables | Remove that dependency first; SeedKit will not cascade |
| `edited by hand` | The dataset was modified since it was generated | Keep it, or use `--force` to discard the edits |
| `already exists` | An export or config file is present | For exports, use `--force` or another `--out` |
| `without double-booking` | Too many bookings for the number of people | Add students or tutors, or reduce bookings |
| `ECONNREFUSED` | Nothing is listening at that address | Start PostgreSQL or correct the port |
