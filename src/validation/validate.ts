import { ENTITY_NAMES, recordSchemas } from "../domain/schema.js";
import type { Dataset, EntityName } from "../domain/schema.js";

export type IssueCode =
  | "INVALID_DATASET"
  | "MISSING_FIELD"
  | "INVALID_FIELD"
  | "UNKNOWN_FIELD"
  | "DUPLICATE_ID"
  | "DUPLICATE_VALUE"
  | "BROKEN_REFERENCE"
  | "ROLE_MISMATCH"
  | "REAL_EMAIL_DOMAIN"
  | "INVALID_TIME_ORDER"
  | "PAYMENT_MISMATCH";

export interface ValidationIssue {
  code: IssueCode;
  path: string;
  message: string;
}

export type ValidationResult =
  | { valid: true; dataset: Dataset; issues: [] }
  | { valid: false; issues: ValidationIssue[] };

interface Row {
  entity: EntityName;
  index: number;
  value: Record<string, unknown>;
}

type Rows = Record<EntityName, Row[]>;
type Report = (code: IssueCode, path: string, message: string) => void;

const SINGULAR: Record<EntityName, string> = {
  users: "user",
  students: "student",
  tutors: "tutor",
  bookings: "booking",
  invoices: "invoice",
};

const REFERENCES = [
  { from: "students", field: "userId", to: "users" },
  { from: "tutors", field: "userId", to: "users" },
  { from: "bookings", field: "studentId", to: "students" },
  { from: "bookings", field: "tutorId", to: "tutors" },
  { from: "invoices", field: "bookingId", to: "bookings" },
] as const satisfies readonly { from: EntityName; field: string; to: EntityName }[];

const UNIQUE_FIELDS = [
  { entity: "users", field: "email" },
  { entity: "students", field: "userId" },
  { entity: "tutors", field: "userId" },
  { entity: "invoices", field: "bookingId" },
  { entity: "invoices", field: "number" },
] as const satisfies readonly { entity: EntityName; field: string }[];

export function validateDataset(input: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  const report: Report = (code, path, message) => void issues.push({ code, path, message });

  if (!isObject(input)) {
    report("INVALID_DATASET", "dataset", `Expected an object containing ${ENTITY_NAMES.join(", ")}.`);
    return { valid: false, issues };
  }

  const rows = collectRows(input, report);
  checkFields(rows, report);
  checkUnique(rows, report);
  checkReferences(rows, report);
  checkRoles(rows, report);
  checkEmailDomains(rows, report);
  checkBookings(rows, report);
  checkInvoices(rows, report);

  return issues.length === 0
    ? { valid: true, dataset: input as unknown as Dataset, issues: [] }
    : { valid: false, issues };
}

function collectRows(input: Record<string, unknown>, report: Report): Rows {
  const rows: Rows = { users: [], students: [], tutors: [], bookings: [], invoices: [] };
  for (const key of Object.keys(input)) {
    if (!(ENTITY_NAMES as readonly string[]).includes(key)) {
      report("UNKNOWN_FIELD", key, `"${key}" is not a SeedKit collection.`);
    }
  }
  for (const entity of ENTITY_NAMES) {
    const collection = input[entity];
    if (!Array.isArray(collection)) {
      const problem = collection === undefined ? "is missing" : "is not a list";
      report("INVALID_DATASET", entity, `The "${entity}" collection ${problem}.`);
      continue;
    }
    collection.forEach((value: unknown, index) => {
      if (isObject(value)) rows[entity].push({ entity, index, value });
      else report("INVALID_DATASET", `${entity}[${index}]`, `Expected a ${SINGULAR[entity]} object.`);
    });
  }
  return rows;
}

function checkFields(rows: Rows, report: Report): void {
  for (const entity of ENTITY_NAMES) {
    for (const row of rows[entity]) {
      const result = recordSchemas[entity].safeParse(row.value);
      if (result.success) continue;
      for (const issue of result.error.issues) {
        if (issue.code === "unrecognized_keys") {
          for (const key of issue.keys) {
            report("UNKNOWN_FIELD", pathOf(row, key), `${describe(row)} has unknown field "${key}".`);
          }
          continue;
        }
        const field = String(issue.path[0]);
        if (row.value[field] === undefined) {
          report("MISSING_FIELD", pathOf(row, field), `${describe(row)} is missing required field "${field}".`);
        } else {
          report("INVALID_FIELD", pathOf(row, field), `${describe(row)} has an invalid "${field}": ${issue.message}.`);
        }
      }
    }
  }
}

function checkUnique(rows: Rows, report: Report): void {
  const checks: { entity: EntityName; field: string }[] = [
    ...ENTITY_NAMES.map((entity) => ({ entity, field: "id" })),
    ...UNIQUE_FIELDS,
  ];
  for (const { entity, field } of checks) {
    const firstSeen = new Map<string, Row>();
    for (const row of rows[entity]) {
      const value = stringField(row, field);
      if (value === undefined) continue;
      const first = firstSeen.get(value);
      if (first === undefined) {
        firstSeen.set(value, row);
      } else {
        report(
          field === "id" ? "DUPLICATE_ID" : "DUPLICATE_VALUE",
          pathOf(row, field),
          `${pathOf(row, field)} repeats "${value}", already used by ${pathOf(first, field)}.`,
        );
      }
    }
  }
}

function checkReferences(rows: Rows, report: Report): void {
  for (const { from, field, to } of REFERENCES) {
    const knownIds = new Set(rows[to].map((row) => stringField(row, "id")));
    for (const row of rows[from]) {
      const target = stringField(row, field);
      if (target === undefined || knownIds.has(target)) continue;
      report(
        "BROKEN_REFERENCE",
        pathOf(row, field),
        `${describe(row)} references ${SINGULAR[to]} "${target}", which does not exist.`,
      );
    }
  }
}

function checkRoles(rows: Rows, report: Report): void {
  const roles = new Map(rows.users.map((row) => [stringField(row, "id"), stringField(row, "role")]));
  for (const entity of ["students", "tutors"] as const) {
    const expected = SINGULAR[entity];
    for (const row of rows[entity]) {
      const userId = stringField(row, "userId");
      const role = userId === undefined ? undefined : roles.get(userId);
      if (role !== undefined && role !== expected) {
        report(
          "ROLE_MISMATCH",
          pathOf(row, "userId"),
          `${describe(row)} belongs to user "${userId}", whose role is "${role}" instead of "${expected}".`,
        );
      }
    }
  }
}

function checkEmailDomains(rows: Rows, report: Report): void {
  for (const row of rows.users) {
    const domain = stringField(row, "email")?.split("@")[1]?.toLowerCase();
    if (domain && !/(^|\.)(example\.(com|net|org)|example|test|invalid)$/.test(domain)) {
      report(
        "REAL_EMAIL_DOMAIN",
        pathOf(row, "email"),
        `${describe(row)} uses "${domain}", which could belong to a real person. Use a reserved domain such as example.com.`,
      );
    }
  }
}

function checkBookings(rows: Rows, report: Report): void {
  for (const row of rows.bookings) {
    const startsAt = timeField(row, "startsAt");
    const endsAt = timeField(row, "endsAt");
    if (startsAt !== undefined && endsAt !== undefined && endsAt <= startsAt) {
      report("INVALID_TIME_ORDER", pathOf(row, "endsAt"), `${describe(row)} must end after it starts.`);
    }
  }
}

function checkInvoices(rows: Rows, report: Report): void {
  for (const row of rows.invoices) {
    const issuedAt = timeField(row, "issuedAt");
    const dueAt = timeField(row, "dueAt");
    if (issuedAt !== undefined && dueAt !== undefined && dueAt < issuedAt) {
      report("INVALID_TIME_ORDER", pathOf(row, "dueAt"), `${describe(row)} is due before it was issued.`);
    }
    const { status, paidAt } = row.value;
    if (status === "paid" && paidAt === null) {
      report("PAYMENT_MISMATCH", pathOf(row, "paidAt"), `${describe(row)} is paid but has no payment date.`);
    }
    if ((status === "open" || status === "overdue") && typeof paidAt === "string") {
      report("PAYMENT_MISMATCH", pathOf(row, "paidAt"), `${describe(row)} is ${status} but has a payment date.`);
    }
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(row: Row, field: string): string | undefined {
  const value = row.value[field];
  return typeof value === "string" ? value : undefined;
}

function timeField(row: Row, field: string): number | undefined {
  const time = Date.parse(stringField(row, field) ?? "");
  return Number.isNaN(time) ? undefined : time;
}

function pathOf(row: Row, field: string): string {
  return `${row.entity}[${row.index}].${field}`;
}

function describe(row: Row): string {
  const id = stringField(row, "id");
  const name = SINGULAR[row.entity];
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  return id ? `${label} "${id}"` : `${label} at position ${row.index}`;
}
