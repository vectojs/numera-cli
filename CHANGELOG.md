# Changelog

## 0.2.1

### Patch Changes

- 1270922: Reject multiple value flags in `numera set` instead of silently using the last
  one and writing an ambiguous workbook output.

## 0.2.0

### Minor Changes

- d7e3400: Add safe local workbook inspect, get, and explicit-output set commands for
  Numera JSON, CSV, and XLSX files.

All notable changes to this project are documented in this file.

## Unreleased

### Fixed

- Reject multiple `set` value flags before reading or writing workbook output.

### Added

- Safe local `inspect`, `get`, and explicit-output `set` commands for Numera
  JSON, CSV, and XLSX workbooks.
- Atomic same-directory output replacement and stable command diagnostics.
