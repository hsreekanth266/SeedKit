import type { Faker } from "@faker-js/faker";
import { SUBJECTS } from "../domain/schema.js";
import type { GenerationOptions, Student, Tutor, User, UserRole } from "../domain/schema.js";
import { DAY_MS, createRandom, toIso } from "./random.js";

export interface UserGenerationOptions extends Pick<GenerationOptions, "seed" | "referenceDate"> {
  counts: { students: number; tutors: number; admins: number };
}

export interface GeneratedUsers {
  users: User[];
  students: Student[];
  tutors: Tutor[];
}

export const MIN_ACCOUNT_AGE_DAYS = 200;
const MAX_ACCOUNT_AGE_DAYS = 730;

export function generateUsers(options: UserGenerationOptions): GeneratedUsers {
  for (const [name, count] of Object.entries(options.counts)) {
    if (!Number.isSafeInteger(count) || count < 0) {
      throw new RangeError(`counts.${name} must be a non-negative whole number, received ${count}.`);
    }
  }
  if (!Number.isSafeInteger(options.seed)) {
    throw new RangeError(`seed must be a whole number, received ${options.seed}.`);
  }
  const now = Date.parse(options.referenceDate);
  if (Number.isNaN(now)) {
    throw new RangeError(`referenceDate is not a valid date: ${options.referenceDate}`);
  }

  const randomFor = createRandom(options.seed);
  const users: User[] = [];
  const students: Student[] = [];
  const tutors: Tutor[] = [];

  for (let i = 0; i < options.counts.students; i++) {
    const random = randomFor("student", i);
    const user = createUser(random, "student", i, now);
    users.push(user);
    students.push({
      id: random.string.uuid(),
      userId: user.id,
      gradeLevel: random.number.int({ min: 1, max: 12 }),
    });
  }

  for (let i = 0; i < options.counts.tutors; i++) {
    const random = randomFor("tutor", i);
    const user = createUser(random, "tutor", i, now);
    const subjects = random.helpers.arrayElements(SUBJECTS, { min: 1, max: 3 });
    const years = random.number.int({ min: 1, max: 20 });
    users.push(user);
    tutors.push({
      id: random.string.uuid(),
      userId: user.id,
      subjects,
      hourlyRateCents: random.number.int({ min: 25, max: 120 }) * 100,
      bio: `${years} ${years === 1 ? "year" : "years"} of experience teaching ${subjects.join(", ")}.`,
    });
  }

  for (let i = 0; i < options.counts.admins; i++) {
    users.push(createUser(randomFor("admin", i), "admin", i, now));
  }

  return { users, students, tutors };
}

function createUser(random: Faker, role: UserRole, index: number, now: number): User {
  const firstName = random.person.firstName();
  const lastName = random.person.lastName();
  return {
    id: random.string.uuid(),
    role,
    firstName,
    lastName,
    email: fictionalEmail(role, index, firstName, lastName),
    createdAt: toIso(now - random.number.int({ min: MIN_ACCOUNT_AGE_DAYS, max: MAX_ACCOUNT_AGE_DAYS }) * DAY_MS),
  };
}

function fictionalEmail(role: UserRole, index: number, firstName: string, lastName: string): string {
  return `${slug(firstName)}.${slug(lastName)}.${role}${index + 1}@example.com`;
}

function slug(name: string): string {
  return name.normalize("NFKD").replace(/[^a-zA-Z]/g, "").toLowerCase() || "user";
}
