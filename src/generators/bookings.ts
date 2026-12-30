import type { Booking, Student, Tutor } from "../domain/schema.js";
import { DAY_MS, HOUR_MS, toIso } from "./random.js";
import type { RandomFor } from "./random.js";

const DAYS_BACK = 180;
const DAYS_AHEAD = 30;
const FIRST_HOUR = 9;
const HOURS_PER_DAY = 9;
const SLOT_COUNT = (DAYS_BACK + DAYS_AHEAD) * HOURS_PER_DAY;

export const MAX_BOOKINGS_PER_PERSON = 500;

export function generateBookings(
  randomFor: RandomFor,
  count: number,
  now: number,
  students: readonly Student[],
  tutors: readonly Tutor[],
): Booking[] {
  const capacity = MAX_BOOKINGS_PER_PERSON * Math.min(students.length, tutors.length);
  if (count > capacity) {
    throw new RangeError(
      `Cannot create ${count} bookings for ${students.length} students and ${tutors.length} tutors ` +
        `without double-booking (maximum ${capacity}). Add students or tutors, or reduce bookings.`,
    );
  }

  const midnight = Math.floor(now / DAY_MS) * DAY_MS;
  const occupied = new Set<string>();
  const bookings: Booking[] = [];

  for (let i = 0; i < count; i++) {
    const random = randomFor("booking", i);
    const student = random.helpers.arrayElement(students);
    const tutor = random.helpers.arrayElement(tutors);

    const firstSlot = random.number.int({ min: 0, max: SLOT_COUNT - 1 });
    let slot = firstSlot;
    while (occupied.has(`${student.id}:${slot}`) || occupied.has(`${tutor.id}:${slot}`)) {
      slot = (slot + 1) % SLOT_COUNT;
      if (slot === firstSlot) throw new Error("No free time slot is left. Add students or tutors, or reduce bookings.");
    }
    occupied.add(`${student.id}:${slot}`).add(`${tutor.id}:${slot}`);

    const day = Math.floor(slot / HOURS_PER_DAY) - DAYS_BACK;
    const startsAt = midnight + day * DAY_MS + (FIRST_HOUR + (slot % HOURS_PER_DAY)) * HOUR_MS;
    const endsAt = startsAt + HOUR_MS;
    const createdAt = Math.min(startsAt - random.number.int({ min: 1, max: 14 }) * DAY_MS, now);

    bookings.push({
      id: random.string.uuid(),
      studentId: student.id,
      tutorId: tutor.id,
      subject: random.helpers.arrayElement(tutor.subjects),
      startsAt: toIso(startsAt),
      endsAt: toIso(endsAt),
      status:
        endsAt <= now
          ? random.helpers.weightedArrayElement([
              { weight: 80, value: "completed" as const },
              { weight: 12, value: "cancelled" as const },
              { weight: 8, value: "no_show" as const },
            ])
          : random.helpers.weightedArrayElement([
              { weight: 70, value: "confirmed" as const },
              { weight: 20, value: "pending" as const },
              { weight: 10, value: "cancelled" as const },
            ]),
      createdAt: toIso(createdAt),
    });
  }
  return bookings;
}
