import type { CellValue, Table } from "./tables.js";

export function toCsv(table: Table): string {
  return [table.columns, ...table.rows].map((row) => row.map(toCell).join(",") + "\n").join("");
}

function toCell(value: CellValue): string {
  const text = value === null ? "" : Array.isArray(value) ? value.join(";") : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
