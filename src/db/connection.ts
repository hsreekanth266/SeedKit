import pg from "pg";

export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface Connection extends SqlClient {
  readonly host: string;
  readonly database: string;
  connect(): Promise<void>;
  close(): Promise<void>;
}

export function createConnection(url: string): Connection {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
  return {
    host: client.host,
    database: client.database ?? "",
    connect: async () => void (await client.connect()),
    close: () => client.end(),
    query: async <T>(sql: string, params?: unknown[]) => {
      const result = await client.query(sql, params);
      return { rows: result.rows as T[] };
    },
  };
}
