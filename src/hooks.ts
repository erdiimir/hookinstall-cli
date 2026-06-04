import { access, chmod, copyFile, mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";

const HOOK_NAME = /^[a-z][a-z0-9-]{0,62}$/;
const SUFFIXES = [".sh", ".bash", ""];

export type HookEntry = {
  name: string;
  source: string;
};

export type InstallOptions = {
  gitDir: string;
  force: boolean;
  dryRun: boolean;
};

export type InstallResult = {
  installed: string[];
  overwritten: string[];
  skipped: string[];
};

export function normalizeHookName(fileName: string): string | null {
  const lower = fileName.toLowerCase();
  for (const suffix of SUFFIXES) {
    if (suffix === "" && lower.includes(".")) {
      continue;
    }
    if (!lower.endsWith(suffix)) {
      continue;
    }
    const base = suffix === "" ? lower : lower.slice(0, -suffix.length);
    if (base.length > 0 && HOOK_NAME.test(base)) {
      return base;
    }
  }
  return null;
}

export async function discoverHooks(sourceDir: string): Promise<HookEntry[]> {
  const entries = await readdir(sourceDir, { withFileTypes: true });
  const hooks: HookEntry[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    const name = normalizeHookName(entry.name);
    if (name === null) {
      continue;
    }
    hooks.push({ name, source: path.join(sourceDir, entry.name) });
  }
  hooks.sort((left, right) => left.name.localeCompare(right.name));
  return hooks;
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

export async function installHooks(
  hooks: HookEntry[],
  options: InstallOptions,
): Promise<InstallResult> {
  const result: InstallResult = { installed: [], overwritten: [], skipped: [] };
  const hooksDir = path.join(options.gitDir, "hooks");
  if (!options.dryRun) {
    await mkdir(hooksDir, { recursive: true });
  }
  for (const hook of hooks) {
    const target = path.join(hooksDir, hook.name);
    const present = await pathExists(target);
    if (present && !options.force) {
      result.skipped.push(hook.name);
      continue;
    }
    const bucket = present ? result.overwritten : result.installed;
    if (!options.dryRun) {
      await copyFile(hook.source, target);
      const sourceMode = (await stat(hook.source)).mode & 0o777;
      await chmod(target, sourceMode | 0o111);
    }
    bucket.push(hook.name);
  }
  return result;
}

export function formatReport(result: InstallResult): string {
  return [
    `installed ${result.installed.length}`,
    `overwritten ${result.overwritten.length}`,
    `skipped ${result.skipped.length}`,
  ].join("\n");
}
