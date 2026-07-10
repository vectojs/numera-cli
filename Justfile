default:
    @just --list

verify:
    bun run verify

test:
    bun test

build:
    bun run build

pack:
    npm pack --dry-run
