import { describe, expect, it } from "vitest";
import { validateDataset } from "../../src/validation/validate.js";
import { validDataset } from "../fixtures.js";

const GHOST = "00000000-0000-4000-8000-000000000000";

function issuesAfter(damage: (data: any) => void) {
  const data = validDataset();
  damage(data);
  return validateDataset(data).issues;
}

describe("validateDataset", () => {
  it("accepts a generated dataset", () => {
    expect(validateDataset(validDataset())).toMatchObject({ valid: true, issues: [] });
  });

  it.each([
    ["a booking with an unknown student", (d: any) => (d.bookings[3].studentId = GHOST), "BROKEN_REFERENCE", "bookings[3].studentId"],
    ["a booking with an unknown tutor", (d: any) => (d.bookings[3].tutorId = GHOST), "BROKEN_REFERENCE", "bookings[3].tutorId"],
    ["an invoice with an unknown booking", (d: any) => (d.invoices[1].bookingId = GHOST), "BROKEN_REFERENCE", "invoices[1].bookingId"],
    ["a student with an unknown user", (d: any) => (d.students[0].userId = GHOST), "BROKEN_REFERENCE", "students[0].userId"],
    ["a tutor ID used as a student", (d: any) => (d.bookings[0].studentId = d.tutors[0].id), "BROKEN_REFERENCE", "bookings[0].studentId"],
    ["a missing field", (d: any) => delete d.users[2].email, "MISSING_FIELD", "users[2].email"],
    ["a missing reference", (d: any) => delete d.bookings[2].tutorId, "MISSING_FIELD", "bookings[2].tutorId"],
    ["a missing nullable field", (d: any) => delete d.invoices[0].paidAt, "MISSING_FIELD", "invoices[0].paidAt"],
    ["an empty field", (d: any) => (d.users[2].firstName = "  "), "INVALID_FIELD", "users[2].firstName"],
    ["a null field", (d: any) => (d.users[2].firstName = null), "INVALID_FIELD", "users[2].firstName"],
    ["a wrongly typed field", (d: any) => (d.invoices[0].amountCents = "100"), "INVALID_FIELD", "invoices[0].amountCents"],
    ["an impossible date", (d: any) => (d.users[0].createdAt = "2025-02-30T00:00:00.000Z"), "INVALID_FIELD", "users[0].createdAt"],
    ["an unknown field", (d: any) => (d.users[0].nickname = "x"), "UNKNOWN_FIELD", "users[0].nickname"],
    ["an unknown collection", (d: any) => (d.payments = []), "UNKNOWN_FIELD", "payments"],
    ["a missing collection", (d: any) => { d.invoices = undefined; }, "INVALID_DATASET", "invoices"],
    ["a record that is not an object", (d: any) => d.invoices.push(7), "INVALID_DATASET", "invoices[39]"],
    ["a duplicate email", (d: any) => (d.users[1].email = d.users[0].email), "DUPLICATE_VALUE", "users[1].email"],
    ["two invoices for one booking", (d: any) => (d.invoices[1].bookingId = d.invoices[0].bookingId), "DUPLICATE_VALUE", "invoices[1].bookingId"],
    ["a profile with the wrong role", (d: any) => (d.students[0].userId = d.users.at(-1).id), "ROLE_MISMATCH", "students[0].userId"],
    ["a real email domain", (d: any) => (d.users[0].email = "a@gmail.com"), "REAL_EMAIL_DOMAIN", "users[0].email"],
    ["a lookalike email domain", (d: any) => (d.users[0].email = "a@myexample.com"), "REAL_EMAIL_DOMAIN", "users[0].email"],
    ["a booking that ends before it starts", (d: any) => (d.bookings[0].endsAt = d.bookings[0].createdAt), "INVALID_TIME_ORDER", "bookings[0].endsAt"],
  ])("reports exactly one issue for %s", (_name, damage, code, path) => {
    const issues = issuesAfter(damage);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code, path });
  });

  it("reports duplicate IDs in every collection", () => {
    for (const entity of ["users", "students", "tutors", "bookings", "invoices"] as const) {
      const issues = issuesAfter((d) => (d[entity][1].id = d[entity][0].id));
      expect(issues).toContainEqual(expect.objectContaining({ code: "DUPLICATE_ID", path: `${entity}[1].id` }));
    }
  });

  it("reports payment dates that contradict the status", () => {
    const paid = validDataset().invoices.findIndex((invoice) => invoice.status === "paid");
    expect(issuesAfter((d) => (d.invoices[paid].paidAt = null))[0]?.code).toBe("PAYMENT_MISMATCH");
    expect(issuesAfter((d) => (d.invoices[paid].status = "open"))[0]?.code).toBe("PAYMENT_MISMATCH");
  });

  it("explains the problem in plain language", () => {
    const { id } = validDataset().bookings[3]!;
    const [issue] = issuesAfter((d) => (d.bookings[3].tutorId = GHOST));
    expect(issue?.message).toBe(`Booking "${id}" references tutor "${GHOST}", which does not exist.`);
  });

  it("reports all problems, not just the first", () => {
    const issues = issuesAfter((d) => {
      delete d.users[0].email;
      d.bookings[0].studentId = GHOST;
      d.invoices[0].bookingId = GHOST;
    });
    expect(issues.map((issue) => issue.code)).toEqual(["MISSING_FIELD", "BROKEN_REFERENCE", "BROKEN_REFERENCE"]);
  });

  it("never changes the input", () => {
    const data: any = validDataset();
    data.bookings[0].tutorId = GHOST;
    data.users[0].firstName = "  padded  ";
    const before = structuredClone(data);
    validateDataset(data);
    expect(data).toEqual(before);
  });

  it.each([null, undefined, [], "text", 5])("reports %j instead of throwing", (input) => {
    expect(validateDataset(input)).toMatchObject({ valid: false, issues: [{ code: "INVALID_DATASET" }] });
  });
});
