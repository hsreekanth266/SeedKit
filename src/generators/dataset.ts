import type { Dataset, GenerationOptions } from "../domain/schema.js";
import { generateBookings } from "./bookings.js";
import { generateInvoices } from "./invoices.js";
import { createRandom } from "./random.js";
import { generateUsers } from "./users.js";

export function generateDataset(options: GenerationOptions): Dataset {
  const people = generateUsers(options);
  const now = Date.parse(options.referenceDate);
  const randomFor = createRandom(options.seed);
  const bookings = generateBookings(randomFor, options.counts.bookings, now, people.students, people.tutors);
  const invoices = generateInvoices(randomFor, now, bookings, people.tutors);
  return { ...people, bookings, invoices };
}
