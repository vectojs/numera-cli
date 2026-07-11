#!/usr/bin/env node

import { CliError } from "./CliError";
import { getRange, inspectWorkbook, setCellAndWrite } from "./commands";
import { loadWorkbook } from "./workbookFiles";

interface ParsedSetValue {
  raw: string;
  output: string;
}

async function run(arguments_: string[]): Promise<string> {
  const [command, path, sheetName, target, ...rest] = arguments_;
  if (command === "inspect" && path) {
    const loaded = await loadWorkbook(path);
    return JSON.stringify(inspectWorkbook(loaded.workbook, loaded.format));
  }
  if (command === "get" && path && sheetName && target) {
    const loaded = await loadWorkbook(path);
    return JSON.stringify(getRange(loaded.workbook, sheetName, target));
  }
  if (command === "set" && path && sheetName && target) {
    const value = parseSetValue(rest);
    const loaded = await loadWorkbook(path);
    await setCellAndWrite(
      loaded.workbook,
      path,
      sheetName,
      target,
      value.raw,
      value.output,
    );
    return JSON.stringify({
      output: value.output,
      sheet: sheetName,
      address: target.toUpperCase(),
    });
  }
  throw new CliError("INVALID_ARGUMENT", usage());
}

function parseSetValue(arguments_: string[]): ParsedSetValue {
  let raw: string | undefined;
  let output: string | undefined;
  let valueFlagCount = 0;
  const setRaw = (value: string): void => {
    valueFlagCount++;
    if (valueFlagCount > 1)
      throw new CliError(
        "INVALID_ARGUMENT",
        "set requires exactly one value flag",
      );
    raw = value;
  };
  for (let index = 0; index < arguments_.length; index += 2) {
    const flag = arguments_[index];
    const value = arguments_[index + 1];
    if (!value)
      throw new CliError("INVALID_ARGUMENT", `Missing value for ${flag}`);
    if (flag === "--text") setRaw(value);
    else if (flag === "--number") {
      if (!Number.isFinite(Number(value)))
        throw new CliError("INVALID_ARGUMENT", `Invalid number: ${value}`);
      setRaw(value);
    } else if (flag === "--boolean") {
      if (value !== "true" && value !== "false")
        throw new CliError("INVALID_ARGUMENT", `Invalid boolean: ${value}`);
      setRaw(value.toUpperCase());
    } else if (flag === "--formula")
      setRaw(value.startsWith("=") ? value : `=${value}`);
    else if (flag === "--output") output = value;
    else throw new CliError("INVALID_ARGUMENT", `Unknown option: ${flag}`);
  }
  if (raw === undefined)
    throw new CliError("INVALID_ARGUMENT", "set requires one value flag");
  if (!output)
    throw new CliError("INVALID_ARGUMENT", "set requires --output <path>");
  return { raw, output };
}

function usage(): string {
  return "Usage: numera inspect <file> | get <file> <sheet> <range> | set <file> <sheet> <cell> (--text|--number|--boolean|--formula) <value> --output <file>";
}

void run(Bun.argv.slice(2))
  .then((output) => process.stdout.write(`${output}\n`))
  .catch((error: unknown) => {
    const diagnostic =
      error instanceof CliError
        ? `${error.code}: ${error.message}`
        : `UNEXPECTED: ${String(error)}`;
    process.stderr.write(`${diagnostic}\n`);
    process.exitCode = 1;
  });

export { parseSetValue, run };
