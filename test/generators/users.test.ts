import { faker } from "@faker-js/faker";
import { describe, expect, it } from "vitest";
import { generateUsers } from "../../src/generators/users.js";

const options = {
  seed: 42,
  referenceDate: "2026-01-01T00:00:00.000Z",
  counts: { students: 30, tutors: 10, admins: 3 },
};

describe("generateUsers", () => {
  it("creates the requested number of each role", () => {
    const { users, students, tutors } = generateUsers(options);
    const count = (role: string) => users.filter((user) => user.role === role).length;
    expect([count("student"), count("tutor"), count("admin")]).toEqual([30, 10, 3]);
    expect([students.length, tutors.length]).toEqual([30, 10]);
  });

  it("links every profile to a user with the matching role", () => {
    const { users, students, tutors } = generateUsers(options);
    const roles = new Map(users.map((user) => [user.id, user.role]));
    expect(students.every((student) => roles.get(student.userId) === "student")).toBe(true);
    expect(tutors.every((tutor) => roles.get(tutor.userId) === "tutor")).toBe(true);
  });

  it("gives the same output for the same seed, whatever else uses Faker", () => {
    const first = generateUsers(options);
    faker.seed(999);
    faker.person.firstName();
    expect(generateUsers(options)).toEqual(first);
  });

  it("gives different output for a different seed", () => {
    expect(generateUsers({ ...options, seed: 43 })).not.toEqual(generateUsers(options));
  });

  it("keeps existing people when counts grow", () => {
    const small = generateUsers(options);
    const large = generateUsers({ ...options, counts: { students: 50, tutors: 20, admins: 3 } });
    expect(large.students.slice(0, 30)).toEqual(small.students);
    expect(large.tutors.slice(0, 10)).toEqual(small.tutors);
  });

  it("keeps emails and IDs unique at scale, on a reserved domain", () => {
    const { users } = generateUsers({ ...options, counts: { students: 5000, tutors: 500, admins: 50 } });
    expect(new Set(users.map((user) => user.email)).size).toBe(users.length);
    expect(new Set(users.map((user) => user.id)).size).toBe(users.length);
    for (const user of users) {
      expect(user.email).toMatch(/^[a-z]+\.[a-z]+\.(student|tutor|admin)\d+@example\.com$/);
    }
  });

  it("supports zero people", () => {
    const counts = { students: 0, tutors: 0, admins: 0 };
    expect(generateUsers({ ...options, counts })).toEqual({ users: [], students: [], tutors: [] });
  });

  it.each([
    [{ ...options, counts: { ...options.counts, students: -1 } }, "counts.students"],
    [{ ...options, counts: { ...options.counts, tutors: 1.5 } }, "counts.tutors"],
    [{ ...options, seed: Number.NaN }, "seed"],
    [{ ...options, referenceDate: "someday" }, "referenceDate"],
  ])("rejects bad options (%#)", (bad, message) => {
    expect(() => generateUsers(bad)).toThrow(message);
  });
});
