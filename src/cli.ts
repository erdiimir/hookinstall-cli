import path from "node:path";

import { discoverHooks, formatReport, installHooks } from "./hooks.ts";

export type CliOptions = {
  sourceDir: string;
  gitDir: string;
  force: boolean;
  dryRun: boolean;
  listOnly: boolean;
};

const USAGE =
  "usage: hookinstall <hooks-dir> [--git-dir <path>] [--force] [--dry-run] [--list]";

export function parseArgs(argv: string[], cwd: string): CliOptions {
  const options: CliOptions = {
    sourceDir: "",
    gitDir: path.join(cwd, ".git"),
    force: false,
    dryRun: false,
    listOnly: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--force") {
      options.force = true;
    } else if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--list") {
      options.listOnly = true;
    } else if (arg === "--git-dir") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error("--git-dir needs a value");
      }
      options.gitDir = path.resolve(cwd, value);
      index += 1;
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) {
    throw new Error(USAGE);
  }
  options.sourceDir = path.resolve(cwd, positional[0]);
  return options;
}

export async function run(argv: string[], cwd: string): Promise<number> {
  const options = parseArgs(argv, cwd);
  const hooks = await discoverHooks(options.sourceDir);
  if (options.listOnly) {
    for (const hook of hooks) {
      process.stdout.write(`${hook.name}\t${hook.source}\n`);
    }
    return 0;
  }
  const result = await installHooks(hooks, {
    gitDir: options.gitDir,
    force: options.force,
    dryRun: options.dryRun,
  });
  process.stdout.write(`${formatReport(result)}\n`);
  return 0;
}

const entry = process.argv[1];
const invokedDirectly = entry !== undefined && import.meta.url.endsWith(path.basename(entry));

if (invokedDirectly) {
  run(process.argv.slice(2), process.cwd())
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`${message}\n`);
      process.exitCode = 2;
    });
}
