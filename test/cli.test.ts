import { afterEach, expect, test } from "bun:test";
import { Workbook, toWorkbookJson } from "@vectojs/numera-core";

import { parseCellRange } from "../src/a1";
import { CliError } from "../src/CliError";
import { getRange, inspectWorkbook, setCellAndWrite } from "../src/commands";
import { detectWorkbookFormat, loadWorkbook } from "../src/workbookFiles";

const paths: string[] = [];

afterEach(async () => {
  for (const path of paths.splice(0)) {
    const file = Bun.file(path);
    if (await file.exists()) await file.delete();
  }
});

test("parses single-cell and normalized A1 ranges", () => {
  expect(parseCellRange("b2")).toEqual({ r1: 1, c1: 1, r2: 1, c2: 1 });
  expect(parseCellRange("C3:A1")).toEqual({ r1: 0, c1: 0, r2: 2, c2: 2 });
});

test("reports stable input-format diagnostics", () => {
  expect(() => detectWorkbookFormat("workbook.ods")).toThrow(CliError);
});

test("inspects and gets sparse workbook values", () => {
  const workbook = new Workbook({ name: "Budget" });
  workbook.activeSheet.model.setCell(0, 0, "42");
  expect(inspectWorkbook(workbook, "json")).toEqual({
    format: "json",
    activeSheet: "Budget",
    sheets: [{ name: "Budget", populatedCells: 1, rows: 10000, cols: 100 }],
  });
  expect(getRange(workbook, "Budget", "A1:B1")).toEqual({
    sheet: "Budget",
    range: "A1:B1",
    cells: [
      { address: "A1", raw: "42", display: "42" },
      { address: "B1", raw: "", display: "" },
    ],
  });
});

test("writes a JSON workbook only to an explicit distinct output", async () => {
  const input = `${import.meta.dir}/fixture.numera.json`;
  const output = `${import.meta.dir}/edited.numera.json`;
  paths.push(input, output);
  const source = new Workbook({ name: "Budget" });
  source.activeSheet.model.setCell(0, 0, "1");
  await Bun.write(input, toWorkbookJson(source));
  const loaded = await loadWorkbook(input);

  await setCellAndWrite(
    loaded.workbook,
    input,
    "Budget",
    "B2",
    "=A1*2",
    output,
  );

  expect(await Bun.file(input).text()).toBe(toWorkbookJson(source));
  const edited = await loadWorkbook(output);
  expect(edited.workbook.activeSheet.model.getRaw(1, 1)).toBe("=A1*2");
  expect(edited.workbook.activeSheet.model.getDisplay(1, 1)).toBe("2");
});

test("rejects accidental in-place output", async () => {
  const workbook = new Workbook();
  await expect(
    setCellAndWrite(workbook, "input.json", "Sheet 1", "A1", "2", "input.json"),
  ).rejects.toMatchObject({
    code: "OUTPUT_EQUALS_INPUT",
  });
});

test("round-trips a modified XLSX through published adapters", async () => {
  const input = `${import.meta.dir}/fixture.xlsx`;
  const output = `${import.meta.dir}/edited.xlsx`;
  paths.push(input, output);
  const source = new Workbook({ name: "Budget" });
  source.activeSheet.model.setCell(0, 0, "5");
  const { encodeXlsx } = await import("@vectojs/numera-xlsx");
  await Bun.write(input, await encodeXlsx(source));

  const loaded = await loadWorkbook(input);
  await setCellAndWrite(
    loaded.workbook,
    input,
    "Budget",
    "B1",
    "=A1*3",
    output,
  );
  const edited = await loadWorkbook(output);
  expect(edited.workbook.activeSheet.model.getDisplay(0, 1)).toBe("15");
});

test("rejects multiple value flags without creating output", async () => {
  const input = `${import.meta.dir}/multiple-values.numera.json`;
  const output = `${import.meta.dir}/multiple-values-output.numera.json`;
  paths.push(input, output);
  const source = new Workbook({ name: "Budget" });
  await Bun.write(input, toWorkbookJson(source));

  const child = Bun.spawn(
    [
      process.execPath,
      `${import.meta.dir}/../src/cli.ts`,
      "set",
      input,
      "Budget",
      "B2",
      "--number",
      "42",
      "--text",
      "silently-wins",
      "--output",
      output,
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  const [exitCode, stderr] = await Promise.all([
    child.exited,
    new Response(child.stderr).text(),
  ]);

  expect(exitCode).toBe(1);
  expect(stderr).toContain(
    "INVALID_ARGUMENT: set requires exactly one value flag",
  );
  expect(await Bun.file(output).exists()).toBe(false);
});
