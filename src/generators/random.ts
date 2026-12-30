import { createHash } from "node:crypto";
import { Faker, base, en } from "@faker-js/faker";

export type RandomFor = (stream: string, index: number) => Faker;

export function createRandom(seed: number): RandomFor {
  const faker = new Faker({ locale: [en, base] });
  return (stream, index) => {
    const digest = createHash("sha256").update(`${seed}:${stream}:${index}`).digest();
    faker.seed([0, 4, 8, 12].map((offset) => digest.readUInt32BE(offset)));
    return faker;
  };
}

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

export function toIso(ms: number): string {
  return new Date(ms).toISOString();
}
