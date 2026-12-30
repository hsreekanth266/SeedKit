import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { toCsv } from "../../src/export/csv.js";
import { toSqlScript } from "../../src/export/sql.js";
import { toTables } from "../../src/export/tables.js";
import { validDataset } from "../fixtures.js";

let db: PGlite;
beforeAll(async () => void (db = await PGlite.create()));
afterAll(() => db.close());

describe("CSV export", () => {
  it("quotes special characters and writes null as empty", () => {
    const rows = [["a,b", 'say "hi"', "two\nlines", ["x", "y"], null, 5]];
    expect(toCsv({ name: "users", columns: ["a", "b", "c", "d", "e", "f"], rows })).toBe(
      'a,b,c,d,e,f\n"a,b","say ""hi""","two\nlines",x;y,,5\n',
    );
  });
});

describe("SQL export", () => {
  it("runs in PostgreSQL and preserves awkward text", async () => {
    const dataset = validDataset();
    const bio = `O'Brien \\'; DROP TABLE x; -- "quoted"\nnew line`;
    dataset.tutors[0]!.bio = bio;
    const script = toSqlScript("seedkit", toTables(dataset));
    await db.exec(script);

    const tutor = await db.query("SELECT bio, subjects FROM seedkit.tutors WHERE id = $1", [dataset.tutors[0]!.id]);
    expect(tutor.rows).toEqual([{ bio, subjects: dataset.tutors[0]!.subjects }]);
    const invoices = await db.query("SELECT count(*)::int AS n FROM seedkit.invoices");
    expect(invoices.rows).toEqual([{ n: dataset.invoices.length }]);

    await expect(db.exec(script)).rejects.toThrow("already exists");
    await db.exec("ROLLBACK");
  });

  it("omits inserts for empty tables", () => {
    const empty = { users: [], students: [], tutors: [], bookings: [], invoices: [] };
    expect(toSqlScript("seedkit", toTables(empty))).not.toContain("INSERT INTO seedkit.users");
  });
});
