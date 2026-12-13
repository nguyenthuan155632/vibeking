import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { buildContextSearchBody } from "./recall-core.mjs";
import { workspaceResourceUris } from "./workspace-peer.mjs";

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "vk-workspace-peer-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, env: { HOME: join(dir, "home"), VIBEKING_STATE_DIR: join(dir, "state") } };
}

function repo(dir, name, remote) {
  const root = join(dir, name);
  mkdirSync(join(root, ".git"), { recursive: true });
  writeFileSync(join(root, ".git", "config"), `[remote "origin"]\n\turl = ${remote}\n`);
  return root;
}

test("a repository is looked up by directory name, then by remote name", (t) => {
  const { dir, env } = scratch(t);
  const root = repo(dir, "My-Shop", "git@github.com:acme/shop.git");
  mkdirSync(join(root, "app"));
  assert.deepEqual(workspaceResourceUris({ cwd: join(root, "app"), env }), [
    "vibe://resources/My-Shop",
    "vibe://resources/shop",
  ]);
});

test("a linked worktree uses the main checkout", (t) => {
  const { dir, env } = scratch(t);
  const root = repo(dir, "shop", "https://github.com/acme/shop.git");
  const gitDir = join(root, ".git", "worktrees", "wt-fix");
  mkdirSync(gitDir, { recursive: true });
  writeFileSync(join(gitDir, "commondir"), "../..\n");
  const worktree = join(dir, "wt-fix");
  mkdirSync(worktree);
  writeFileSync(join(worktree, ".git"), `gitdir: ${gitDir}\n`);
  assert.deepEqual(workspaceResourceUris({ cwd: worktree, env }), ["vibe://resources/shop"]);
});

test("nothing is preferred outside a repository", (t) => {
  const { dir, env } = scratch(t);
  assert.deepEqual(workspaceResourceUris({ cwd: dir, env }), []);
  assert.equal("preferred_uris" in buildContextSearchBody({}, { preferredUris: [] }), false);
});
