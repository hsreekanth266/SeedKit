import type { Booking, Invoice, Tutor } from "../domain/schema.js";
import { DAY_MS, HOUR_MS, toIso } from "./random.js";
import type { RandomFor } from "./random.js";

const PAYMENT_TERMS_DAYS = 14;

export function generateInvoices(
  randomFor: RandomFor,
  now: number,
  bookings: readonly Booking[],
  tutors: readonly Tutor[],
): Invoice[] {
  const rates = new Map(tutors.map((tutor) => [tutor.id, tutor.hourlyRateCents]));

  return bookings
    .filter((booking) => booking.status === "completed")
    .map((booking, i) => {
      const random = randomFor("invoice", i);
      const rate = rates.get(booking.tutorId);
      if (rate === undefined) throw new Error(`Booking ${booking.id} references unknown tutor ${booking.tutorId}.`);

      const issuedAt = Date.parse(booking.endsAt);
      const hours = (issuedAt - Date.parse(booking.startsAt)) / HOUR_MS;
      const dueAt = issuedAt + PAYMENT_TERMS_DAYS * DAY_MS;
      const paymentDate = issuedAt + random.number.int({ min: 1, max: PAYMENT_TERMS_DAYS - 1 }) * DAY_MS;
      const isPaid = random.datatype.boolean({ probability: 0.85 }) && paymentDate <= now;

      return {
        id: random.string.uuid(),
        bookingId: booking.id,
        number: `INV-${String(i + 1).padStart(6, "0")}`,
        amountCents: Math.round(rate * hours),
        currency: "USD",
        status: isPaid ? "paid" : dueAt < now ? "overdue" : "open",
        issuedAt: toIso(issuedAt),
        dueAt: toIso(dueAt),
        paidAt: isPaid ? toIso(paymentDate) : null,
      };
    });
}
