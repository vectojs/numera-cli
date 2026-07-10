import { toA1, type Workbook } from "@vectojs/numera-core";
import { resolve } from "node:path";

import { parseCellAddress, parseCellRange } from "./a1";
import { CliError } from "./CliError";
import {
  findSheet,
  serializeWorkbook,
  writeOutputAtomically,
} from "./workbookFiles";

export interface InspectResult {
  format: string;
  activeSheet: string;
  sheets: Array<{
    name: string;
    populatedCells: number;
    rows: number;
    cols: number;
  }>;
}

export function inspectWorkbook(
  workbook: Workbook,
  format: string,
): InspectResult {
  return {
    format,
    activeSheet: workbook.activeSheet.name,
    sheets: workbook.sheets.map((sheet) => ({
      name: sheet.name,
      populatedCells: sheet.model.cellCount,
      rows: sheet.model.rows,
      cols: sheet.model.cols,
    })),
  };
}

export function getRange(
  workbook: Workbook,
  sheetName: string,
  sourceRange: string,
) {
  const sheet = findSheet(workbook, sheetName).model;
  const range = parseCellRange(sourceRange);
  if (range.r2 >= sheet.rows || range.c2 >= sheet.cols)
    throw new CliError(
      "RANGE_OUT_OF_BOUNDS",
      `Range is outside sheet bounds: ${sourceRange}`,
    );
  const cells = [];
  for (let row = range.r1; row <= range.r2; row++) {
    for (let col = range.c1; col <= range.c2; col++) {
      cells.push({
        address: toA1({ row, col }),
        raw: sheet.getRaw(row, col),
        display: sheet.getDisplay(row, col),
      });
    }
  }
  return { sheet: sheetName, range: sourceRange.toUpperCase(), cells };
}

export async function setCellAndWrite(
  workbook: Workbook,
  sourcePath: string,
  sheetName: string,
  address: string,
  raw: string,
  outputPath: string,
): Promise<void> {
  if (samePath(sourcePath, outputPath))
    throw new CliError(
      "OUTPUT_EQUALS_INPUT",
      "--output must differ from the input path",
    );
  const cell = parseCellAddress(address);
  const sheet = findSheet(workbook, sheetName).model;
  expandSheetToCell(sheet, cell.row, cell.col);
  sheet.setCell(cell.row, cell.col, raw);
  await writeOutputAtomically(
    outputPath,
    await serializeWorkbook(workbook, outputPath, sheetName),
  );
}

function expandSheetToCell(
  sheet: Workbook["activeSheet"]["model"],
  row: number,
  col: number,
): void {
  if (row < sheet.rows && col < sheet.cols) return;
  const snapshot = sheet.toSnapshot();
  sheet.restoreSnapshot({
    ...snapshot,
    rows: Math.max(sheet.rows, row + 1),
    cols: Math.max(sheet.cols, col + 1),
  });
}

function samePath(left: string, right: string): boolean {
  return resolve(left) === resolve(right);
}
