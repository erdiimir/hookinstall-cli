# hookinstall-cli

Git stores hooks in `.git/hooks`, which is never committed. Every fresh clone starts
with sample hooks and no shared checks. This tool keeps hook scripts in a normal
directory and copies them into place with the executable bit set.

## What it does

- Discovers regular files in the source directory and normalises names
  (`pre-commit.sh` becomes `pre-commit`).
- Copies each script into `.git/hooks`, reusing the source mode and adding execute bits.
- Skips hooks that already exist unless `--force` is passed.
- Supports `--dry-run` and `--list` for inspection without touching the git directory.
- Ignores nested directories and names that do not match `^[a-z][a-z0-9-]*$`.

## Usage

    node --experimental-strip-types src/cli.ts hooks/ --force
    node --experimental-strip-types src/cli.ts hooks/ --list

Sample output:

    installed 2
    overwritten 1
    skipped 0

## Edge cases

- A file with no suffix and a dot in its name is skipped rather than renamed.
- `--git-dir` points at a worktree or a custom clone location.
- `core.hooksPath` moves hooks out of `.git/hooks`; point `--git-dir` at that location.
- Install is not atomic; a failed copy leaves earlier hooks in place.
- Hook scripts still need a shebang line to run on every platform.

## Tests

    node --experimental-strip-types --test tests/*.test.ts

MIT licensed.
