import type { Dataset, EntityName } from "../domain/schema.js";

export type CellValue = string | number | string[] | null;

export interface Table {
  name: EntityName;
  columns: string[];
  rows: CellValue[][];
}

const FIELDS: { [E in EntityName]: readonly (keyof Dataset[E][number])[] } = {
  users: ["id", "role", "firstName", "lastName", "email", "createdAt"],
  students: ["id", "userId", "gradeLevel"],
  tutors: ["id", "userId", "subjects", "hourlyRateCents", "bio"],
  bookings: ["id", "studentId", "tutorId", "subject", "startsAt", "endsAt", "status", "createdAt"],
  invoices: ["id", "bookingId", "number", "amountCents", "currency", "status", "issuedAt", "dueAt", "paidAt"],
};

export function toTables(dataset: Dataset): Table[] {
  return [
    toTable("users", dataset.users),
    toTable("students", dataset.students),
    toTable("tutors", dataset.tutors),
    toTable("bookings", dataset.bookings),
    toTable("invoices", dataset.invoices),
  ];
}

function toTable<E extends EntityName>(name: E, records: Dataset[E]): Table {
  const fields = FIELDS[name];
  return {
    name,
    columns: fields.map((field) => String(field).replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)),
    rows: records.map((record) => fields.map((field) => (record as Record<PropertyKey, CellValue>)[field]!)),
  };
}
