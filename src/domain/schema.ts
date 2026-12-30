import { z } from "zod";

export const SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
  "History",
  "Computer Science",
  "Spanish",
] as const;

const id = z.uuid();
const text = z.string().trim().min(1);
const timestamp = z.iso.datetime();
const cents = z.number().int().min(0).max(100_000_000);

export const userSchema = z.strictObject({
  id,
  role: z.enum(["student", "tutor", "admin"]),
  firstName: text,
  lastName: text,
  email: z.email(),
  createdAt: timestamp,
});

export const studentSchema = z.strictObject({
  id,
  userId: id,
  gradeLevel: z.number().int().min(1).max(12),
});

export const tutorSchema = z.strictObject({
  id,
  userId: id,
  subjects: z.array(z.enum(SUBJECTS)).min(1),
  hourlyRateCents: cents,
  bio: text,
});

export const bookingSchema = z.strictObject({
  id,
  studentId: id,
  tutorId: id,
  subject: z.enum(SUBJECTS),
  startsAt: timestamp,
  endsAt: timestamp,
  status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show"]),
  createdAt: timestamp,
});

export const invoiceSchema = z.strictObject({
  id,
  bookingId: id,
  number: text,
  amountCents: cents,
  currency: z.string().regex(/^[A-Z]{3}$/, "must be a three-letter currency code"),
  status: z.enum(["open", "paid", "overdue"]),
  issuedAt: timestamp,
  dueAt: timestamp,
  paidAt: timestamp.nullable(),
});

export const recordSchemas = {
  users: userSchema,
  students: studentSchema,
  tutors: tutorSchema,
  bookings: bookingSchema,
  invoices: invoiceSchema,
} as const;

export type EntityName = keyof typeof recordSchemas;
export const ENTITY_NAMES = ["users", "students", "tutors", "bookings", "invoices"] as const satisfies readonly EntityName[];

export type Subject = (typeof SUBJECTS)[number];
export type User = z.infer<typeof userSchema>;
export type UserRole = User["role"];
export type Student = z.infer<typeof studentSchema>;
export type Tutor = z.infer<typeof tutorSchema>;
export type Booking = z.infer<typeof bookingSchema>;
export type Invoice = z.infer<typeof invoiceSchema>;

export interface Dataset {
  users: User[];
  students: Student[];
  tutors: Tutor[];
  bookings: Booking[];
  invoices: Invoice[];
}

export interface RecordCounts {
  students: number;
  tutors: number;
  admins: number;
  bookings: number;
}

export interface GenerationOptions {
  seed: number;
  referenceDate: string;
  counts: RecordCounts;
}
