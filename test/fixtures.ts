import type { Dataset, GenerationOptions } from "../src/domain/schema.js";
import { generateDataset } from "../src/generators/dataset.js";

export const options: GenerationOptions = {
  seed: 42,
  referenceDate: "2026-01-01T00:00:00.000Z",
  counts: { students: 20, tutors: 5, admins: 2, bookings: 60 },
};

export function validDataset(): Dataset {
  return generateDataset(options);
}
