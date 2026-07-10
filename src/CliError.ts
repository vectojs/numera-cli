export type CliErrorCode =
  | "INVALID_ARGUMENT"
  | "INPUT_FORMAT_UNSUPPORTED"
  | "OUTPUT_FORMAT_UNSUPPORTED"
  | "SHEET_NOT_FOUND"
  | "RANGE_OUT_OF_BOUNDS"
  | "OUTPUT_EQUALS_INPUT";

/** Stable command diagnostic that is safe to display to automation callers. */
export class CliError extends Error {
  constructor(
    readonly code: CliErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CliError";
  }
}
