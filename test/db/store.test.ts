import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadDataset, planReset, resetData } from "../../src/db/store.js";
import { generateDataset } from "../../src/generators/dataset.js";
import { options, validDataset } from "../fixtures.js";

let db: PGlite;
beforeAll(async () => void (db = await PGlite.create()));
afterAll(() => db.close());
beforeEach(() => db.exec("DROP SCHEMA IF EXISTS seedkit CASCADE; DROP TABLE IF EXISTS public.notes"));

const EMPTY = { users: 0, students: 0, tutors: 0, bookings: 0, invoices: 0 };

describe("loadDataset", () => {
  it("stores every record", async () => {
    const dataset = validDataset();
    await loadDataset(db, "seedkit", dataset);
    expect(await planReset(db, "seedkit")).toEqual({
      users: 27, students: 20, tutors: 5, bookings: 60, invoices: dataset.invoices.length,
    });
    const { rows } = await db.query("SELECT subjects, bio FROM seedkit.tutors WHERE id = $1", [dataset.tutors[0]!.id]);
    expect(rows).toEqual([{ subjects: dataset.tutors[0]!.subjects, bio: dataset.tutors[0]!.bio }]);
  });

  it("splits large tables into several inserts", async () => {
    const counts = { students: 1200, tutors: 5, admins: 0, bookings: 0 };
    await loadDataset(db, "seedkit", generateDataset({ ...options, counts }));
    expect((await planReset(db, "seedkit")).students).toBe(1200);
  });

  it("refuses to add to existing rows", async () => {
    await loadDataset(db, "seedkit", validDataset());
    await expect(loadDataset(db, "seedkit", validDataset())).rejects.toThrow("already contains");
  });

  it("refuses a schema it did not create", async () => {
    await db.exec("CREATE SCHEMA seedkit; CREATE TABLE seedkit.users (id int); INSERT INTO seedkit.users VALUES (1)");
    await expect(loadDataset(db, "seedkit", validDataset())).rejects.toThrow("was not created by SeedKit");
    expect((await db.query("SELECT * FROM seedkit.users")).rows).toHaveLength(1);
  });

  it("leaves nothing behind when the database rejects a row", async () => {
    const dataset = validDataset();
    dataset.invoices[0]!.bookingId = "00000000-0000-4000-8000-000000000000";
    await expect(loadDataset(db, "seedkit", dataset)).rejects.toThrow("foreign key");
    await expect(planReset(db, "seedkit")).rejects.toThrow("does not exist");
  });
});

describe("resetData", () => {
  it("empties SeedKit's tables, touches nothing else, and allows reloading", async () => {
    await db.exec("CREATE TABLE public.notes (body text); INSERT INTO public.notes VALUES ('keep me')");
    await loadDataset(db, "seedkit", validDataset());
    await resetData(db, "seedkit");
    expect(await planReset(db, "seedkit")).toEqual(EMPTY);
    expect((await db.query("SELECT * FROM public.notes")).rows).toHaveLength(1);
    await loadDataset(db, "seedkit", validDataset());
  });

  it("refuses a schema it did not create", async () => {
    await db.exec("CREATE SCHEMA seedkit; CREATE TABLE seedkit.users (id int); INSERT INTO seedkit.users VALUES (1)");
    await expect(resetData(db, "seedkit")).rejects.toThrow("was not created by SeedKit");
    expect((await db.query("SELECT * FROM seedkit.users")).rows).toHaveLength(1);
  });

  it("stops if another table depends on the data", async () => {
    await loadDataset(db, "seedkit", validDataset());
    await db.exec("CREATE TABLE public.notes (user_id uuid REFERENCES seedkit.users (id))");
    await expect(resetData(db, "seedkit")).rejects.toThrow("cannot truncate");
    expect((await planReset(db, "seedkit")).users).toBe(27);
  });
});
