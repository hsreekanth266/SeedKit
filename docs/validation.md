# Validation

`seedkit validate` lists every problem in a dataset. `generate` and `export` run the
same checks before they write anything.

Problems are never fixed for you. Quietly dropping a booking with no tutor would leave
you with a dataset that passes but isn't the one you asked for.

| Code | Reported when |
|---|---|
| `INVALID_DATASET` | a collection is missing or isn't a list of records |
| `MISSING_FIELD` | a required field is absent |
| `INVALID_FIELD` | a value is blank, the wrong type or out of range |
| `UNKNOWN_FIELD` | a field or collection isn't one SeedKit knows |
| `DUPLICATE_ID` | two records in a collection share an ID |
| `DUPLICATE_VALUE` | an email or invoice number repeats, a user has two profiles of the same kind, or a booking has two invoices |
| `BROKEN_REFERENCE` | a booking, invoice or profile points to a record that doesn't exist |
| `ROLE_MISMATCH` | a student or tutor profile belongs to a user with another role |
| `REAL_EMAIL_DOMAIN` | an email isn't on a reserved domain such as `example.com` |
| `INVALID_TIME_ORDER` | a booking ends before it starts, or an invoice is due before it was issued |
| `PAYMENT_MISMATCH` | `paidAt` doesn't agree with the invoice status |

`paidAt` has to be there even when it's null. Unknown fields are errors because an
export would otherwise drop them without telling you.

Double-bookings, tutors teaching subjects they don't list, and invoices that don't match
the tutor's rate are all allowed. The generator avoids them, but you may want them in a
dataset you edit by hand.
