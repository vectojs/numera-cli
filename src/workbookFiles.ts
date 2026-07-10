import {
  fromCsv,
  parseWorkbookJson,
  toCsv,
  toWorkbookJson,
  type Rect,
  Workbook,
} from "@vectojs/numera-core";
import { decodeXlsx, encodeXlsx } from "@vectojs/numera-xlsx";
import { rename, rm } from "node:fs/promises";

import { CliError } from "./CliError";

export type WorkbookFileFormat = "csv" | "json" | "xlsx";

export interface LoadedWorkbook {
  format: WorkbookFileFormat;
  workbook: Workbook;
}

export function detectWorkbookFormat(path: string): WorkbookFileFormat {
  const normalized = path.toLowerCase();
  if (normalized.endsWith(".xlsx")) return "xlsx";
  if (normalized.endsWith(".csv")) return "csv";
  if (normalized.endsWith(".numera.json") || normalized.endsWith(".json"))
    return "json";
  throw new CliError(
    "INPUT_FORMAT_UNSUPPORTED",
    `Unsupported input format: ${path}`,
  );
}

export async function loadWorkbook(path: string): Promise<LoadedWorkbook> {
  const format = detectWorkbookFormat(path);
  const file = Bun.file(path);
  if (!(await file.exists()))
    throw new CliError(
      "INVALID_ARGUMENT",
      `Input file does not exist: ${path}`,
    );
  if (format === "xlsx")
    return {
      format,
      workbook: await decodeXlsx(new Uint8Array(await file.arrayBuffer())),
    };
  const source = await file.text();
  if (format === "json") return { format, workbook: parseWorkbookJson(source) };
  const workbook = new Workbook();
  const sheet = workbook.activeSheet.model;
  for (const write of fromCsv(
    source,
    { row: 0, col: 0 },
    { rows: sheet.rows, cols: sheet.cols },
  ))
    sheet.setCell(write.row, write.col, write.raw);
  return { format, workbook };
}

export async function serializeWorkbook(
  workbook: Workbook,
  outputPath: string,
  sheetName?: string,
): Promise<Uint8Array | string> {
  const format = detectOutputFormat(outputPath);
  if (format === "xlsx") return encodeXlsx(workbook);
  if (format === "json") return toWorkbookJson(workbook);
  const sheet = sheetName
    ? findSheet(workbook, sheetName).model
    : workbook.activeSheet.model;
  const used = sheet.getUsedRange();
  const range: Rect = used ?? { r1: 0, c1: 0, r2: 0, c2: 0 };
  return toCsv(sheet, range);
}

export function findSheet(workbook: Workbook, name: string) {
  const sheet = workbook.sheets.find((candidate) => candidate.name === name);
  if (!sheet) throw new CliError("SHEET_NOT_FOUND", `Sheet not found: ${name}`);
  return sheet;
}

export async function writeOutputAtomically(
  outputPath: string,
  content: Uint8Array | string,
): Promise<void> {
  const temporaryPath = `${outputPath}.numera-${crypto.randomUUID()}.tmp`;
  try {
    await Bun.write(temporaryPath, content);
    await rename(temporaryPath, outputPath);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

function detectOutputFormat(path: string): WorkbookFileFormat {
  try {
    return detectWorkbookFormat(path);
  } catch {
    throw new CliError(
      "OUTPUT_FORMAT_UNSUPPORTED",
      `Unsupported output format: ${path}`,
    );
  }
}
