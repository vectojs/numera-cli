import { parseA1, parseRange, type Rect } from "@vectojs/numera-core";

import { CliError } from "./CliError";

export function parseCellAddress(source: string): { row: number; col: number } {
  const cell = parseA1(source.toUpperCase());
  if (!cell)
    throw new CliError("INVALID_ARGUMENT", `Invalid cell address: ${source}`);
  return cell;
}

export function parseCellRange(source: string): Rect {
  const normalized = source.toUpperCase();
  const range = normalized.includes(":")
    ? parseRange(normalized)
    : (() => {
        const cell = parseA1(normalized);
        return cell
          ? { r1: cell.row, c1: cell.col, r2: cell.row, c2: cell.col }
          : null;
      })();
  if (!range)
    throw new CliError("INVALID_ARGUMENT", `Invalid cell range: ${source}`);
  return range;
}
