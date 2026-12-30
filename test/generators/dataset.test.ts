import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { generateDataset } from "../../src/generators/dataset.js";
import { validateDataset } from "../../src/validation/validate.js";
import { options, validDataset } from "../fixtures.js";

describe("generateDataset", () => {
  it("is deterministic", () => {
    expect(validDataset()).toEqual(validDataset());
  });

  it("matches the golden output", () => {
    const hash = createHash("sha256").update(JSON.stringify(validDataset())).digest("hex");
    expect(hash).toMatchInlineSnapshot(`"461e9990ad98251b8b16fb1bd3cfa65c7d8ef6fc05b1adc5c05fd380730535b4"`);
  });

  it.each([0, 1, 2, 3, 1000, Number.MAX_SAFE_INTEGER])("passes validation with seed %d", (seed) => {
    expect(validateDataset(generateDataset({ ...options, seed })).issues).toEqual([]);
  });

  it("never double-books anyone, even when crowded", () => {
    const { bookings } = generateDataset({ ...options, counts: { students: 2, tutors: 2, admins: 0, bookings: 1000 } });
    const slots = bookings.flatMap((b) => [`${b.studentId}:${b.startsAt}`, `${b.tutorId}:${b.startsAt}`]);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it("tells a consistent story", () => {
    const { users, students, tutors, bookings, invoices } = validDataset();
    const joined = new Map(users.map((user) => [user.id, user.createdAt]));
    for (const booking of bookings) {
      const tutor = tutors.find((t) => t.id === booking.tutorId)!;
      const student = students.find((s) => s.id === booking.studentId)!;
      expect(tutor.subjects).toContain(booking.subject);
      expect(booking.createdAt > joined.get(student.userId)!).toBe(true);
      expect(booking.createdAt > joined.get(tutor.userId)!).toBe(true);
      expect(booking.createdAt < booking.startsAt).toBe(true);
      expect(["completed", "no_show"].includes(booking.status) && booking.endsAt > options.referenceDate).toBe(false);
      const invoice = invoices.find((i) => i.bookingId === booking.id);
      expect(invoice?.amountCents).toBe(booking.status === "completed" ? tutor.hourlyRateCents : undefined);
      expect((invoice?.paidAt ?? "") <= options.referenceDate).toBe(true);
    }
  });

  it("explains when there are too few people for the bookings", () => {
    const counts = { students: 5, tutors: 0, admins: 0, bookings: 1 };
    expect(() => generateDataset({ ...options, counts })).toThrow("Add students or tutors");
  });
});
