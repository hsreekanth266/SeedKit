import { ENTITY_NAMES } from "../domain/schema.js";
import type { Dataset, EntityName } from "../domain/schema.js";
import { MARKER_TABLE, createSchemaSql } from "../export/sql.js";
import { toTables } from "../export/tables.js";
import type { SqlClient } from "./connection.js";

export type RowCounts = Record<EntityName, number>;

const ROWS_PER_INSERT = 500;

export async function loadDataset(client: SqlClient, schema: string, dataset: Dataset): Promise<void> {
  await inTransaction(client, async () => {
    if (await isManagedSchema(client, schema)) {
      const total = Object.values(await countRows(client, schema)).reduce((sum, count) => sum + count, 0);
      if (total > 0) {
        throw new Error(`Schema "${schema}" already contains ${total} rows. Run "seedkit reset" first.`);
      }
    } else {
      for (const statement of createSchemaSql(schema).split(/;\n/)) {
        if (statement.trim()) await client.query(statement);
      }
    }

    for (const table of toTables(dataset)) {
      for (let start = 0; start < table.rows.length; start += ROWS_PER_INSERT) {
        const rows = table.rows.slice(start, start + ROWS_PER_INSERT);
        const width = table.columns.length;
        const placeholders = rows.map(
          (_, row) => `(${table.columns.map((_, column) => `$${row * width + column + 1}`).join(", ")})`,
        );
        await client.query(
          `INSERT INTO ${schema}.${table.name} (${table.columns.join(", ")}) VALUES ${placeholders.join(", ")}`,
          rows.flat(),
        );
      }
    }
  });
}

export async function planReset(client: SqlClient, schema: string): Promise<RowCounts> {
  await assertManagedSchema(client, schema);
  return countRows(client, schema);
}

export async function resetData(client: SqlClient, schema: string): Promise<void> {
  await inTransaction(client, async () => {
    await assertManagedSchema(client, schema);
    await client.query(`TRUNCATE ${ENTITY_NAMES.map((name) => `${schema}.${name}`).join(", ")}`);
  });
}

async function assertManagedSchema(client: SqlClient, schema: string): Promise<void> {
  if (!(await isManagedSchema(client, schema))) {
    throw new Error(`Schema "${schema}" does not exist in this database, so there is nothing to reset.`);
  }
}

async function isManagedSchema(client: SqlClient, schema: string): Promise<boolean> {
  const { rows } = await client.query<{ has_marker: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM pg_class WHERE relnamespace = n.oid AND relname = $2 AND relkind = 'r'
     ) AS has_marker
     FROM pg_namespace n WHERE n.nspname = $1`,
    [schema, MARKER_TABLE],
  );
  const found = rows[0];
  if (found === undefined) return false;
  if (!found.has_marker) {
    throw new Error(
      `Schema "${schema}" exists but was not created by SeedKit, so it will not be touched. ` +
        `Set a different database.schema in the config.`,
    );
  }
  return true;
}

async function countRows(client: SqlClient, schema: string): Promise<RowCounts> {
  const counts: RowCounts = { users: 0, students: 0, tutors: 0, bookings: 0, invoices: 0 };
  for (const name of ENTITY_NAMES) {
    const { rows } = await client.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${schema}.${name}`);
    counts[name] = rows[0]?.count ?? 0;
  }
  return counts;
}

async function inTransaction(client: SqlClient, work: () => Promise<void>): Promise<void> {
  await client.query("BEGIN");
  try {
    await work();
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}
