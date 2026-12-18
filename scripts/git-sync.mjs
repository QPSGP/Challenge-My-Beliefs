#!/usr/bin/env node
/**
 * Commit and push local changes. Works on Windows and Linux.
 * The PowerShell script remains for machines that call it directly.
 * Opt out with CURSOR_AUTO_GIT_PUSH=0.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const hookMode = process.argv.includes("--hook");
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function log(message) {
  const line = `[git-sync] ${message}`;
  console.log(line);
  try {
    appendFileSync(path.join(repoRoot, ".cursor/git-sync.log"), `${line}\n`);
  } catch {
    // Logging must not block the sync.
  }
}

const optOut = process.env.CURSOR_AUTO_GIT_PUSH;
if (optOut === "0" || optOut === "false") {
  process.exit(0);
}

if (hookMode && !process.stdin.isTTY) {
  await new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.on("end", resolve);
    process.stdin.on("error", resolve);
  });
}

function git(args) {
  return spawnSync("git", args, { cwd: repoRoot, encoding: "utf8" });
}

const status = git(["status", "--porcelain"]);
if (status.status !== 0) {
  log("git status failed.");
  process.exit(status.status ?? 1);
}
if (!status.stdout.trim()) {
  log("No changes to commit.");
  process.exit(0);
}

const add = git(["add", "-A"]);
if (add.status !== 0) {
  log("git add failed.");
  process.exit(add.status ?? 1);
}

const stamp = `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`;
const message = `chore: auto-sync from Cursor (${stamp})`;
const gitUser = process.env.GIT_USER_NAME || "QPSGP";
const gitEmail = process.env.GIT_USER_EMAIL || "richard@richardleeweatherman.com";
const commit = git([
  "-c",
  `user.name=${gitUser}`,
  "-c",
  `user.email=${gitEmail}`,
  "commit",
  "-m",
  message,
]);
if (commit.status !== 0) {
  log("Nothing committed (or commit failed).");
  process.exit(0);
}

const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
if (branch.status !== 0 || !branch.stdout.trim()) {
  log("Could not detect branch.");
  process.exit(branch.status ?? 1);
}

const branchName = branch.stdout.trim();
const push = git(["push", "origin", branchName]);
if (push.status !== 0) {
  log("git push failed. Check GitHub credentials.");
  process.exit(push.status ?? 1);
}

log(`Pushed to origin/${branchName}. Vercel will deploy if GitHub is connected.`);
