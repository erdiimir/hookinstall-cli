import assert from "node:assert/strict";
import { mkdir, mkdtemp, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { discoverHooks, formatReport, installHooks, normalizeHookName } from "../src/hooks.ts";

type Workspace = {
  sourceDir: string;
  gitDir: string;
};

async function makeWorkspace(): Promise<Workspace> {
  const root = await mkdtemp(path.join(tmpdir(), "hookinstall-"));
  const sourceDir = path.join(root, "hooks");
  const gitDir = path.join(root, "repo", ".git");
  await mkdir(sourceDir, { recursive: true });
  await mkdir(gitDir, { recursive: true });
  return { sourceDir, gitDir };
}

async function seedHook(sourceDir: string, fileName: string, body: string): Promise<void> {
  await writeFile(path.join(sourceDir, fileName), body, "utf8");
}

test("normalizeHookName strips suffixes and lowercases", () => {
  assert.equal(normalizeHookName("pre-commit.sh"), "pre-commit");
  assert.equal(normalizeHookName("Pre-Push"), "pre-push");
  assert.equal(normalizeHookName("notes.txt"), null);
});

test("discoverHooks ignores directories and sorts names", async () => {
  const { sourceDir } = await makeWorkspace();
  await seedHook(sourceDir, "pre-push", "#!/bin/sh\n");
  await seedHook(sourceDir, "commit-msg.sh", "#!/bin/sh\n");
  await mkdir(path.join(sourceDir, "nested"), { recursive: true });
  const hooks = await discoverHooks(sourceDir);
  assert.deepEqual(
    hooks.map((hook) => hook.name),
    ["commit-msg", "pre-push"],
  );
});

test("installHooks copies files with execute bits", async () => {
  const { sourceDir, gitDir } = await makeWorkspace();
  await seedHook(sourceDir, "pre-commit.sh", "#!/bin/sh\nexit 0\n");
  const hooks = await discoverHooks(sourceDir);
  const result = await installHooks(hooks, { gitDir, force: false, dryRun: false });
  assert.deepEqual(result.installed, ["pre-commit"]);
  const target = path.join(gitDir, "hooks", "pre-commit");
  const mode = (await stat(target)).mode;
  assert.notEqual(mode & 0o111, 0);
});

test("installHooks skips existing hooks without force", async () => {
  const { sourceDir, gitDir } = await makeWorkspace();
  await seedHook(sourceDir, "pre-commit", "#!/bin/sh\n");
  await mkdir(path.join(gitDir, "hooks"), { recursive: true });
  await writeFile(path.join(gitDir, "hooks", "pre-commit"), "old\n", "utf8");
  const hooks = await discoverHooks(sourceDir);
  const skipped = await installHooks(hooks, { gitDir, force: false, dryRun: false });
  assert.deepEqual(skipped.skipped, ["pre-commit"]);
  const forced = await installHooks(hooks, { gitDir, force: true, dryRun: false });
  assert.deepEqual(forced.overwritten, ["pre-commit"]);
});

test("dry run reports without writing", async () => {
  const { sourceDir, gitDir } = await makeWorkspace();
  await seedHook(sourceDir, "post-merge", "#!/bin/sh\n");
  const hooks = await discoverHooks(sourceDir);
  const result = await installHooks(hooks, { gitDir, force: false, dryRun: true });
  assert.deepEqual(result.installed, ["post-merge"]);
  await assert.rejects(stat(path.join(gitDir, "hooks", "post-merge")));
});

test("formatReport renders counts", () => {
  const text = formatReport({ installed: ["a"], overwritten: ["b"], skipped: [] });
  assert.equal(text, "installed 1\noverwritten 1\nskipped 0");
});
