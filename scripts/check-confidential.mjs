#!/usr/bin/env node
/**
 * Confidentiality guard. This repository is PUBLIC: internal documents (pricing, costs, margins, strategy, audits,
 * progress logs, dashboard/account notes, runbooks) must never be committed. They live in the owner's private
 * workspace, outside git.
 *
 *   node scripts/check-confidential.mjs           # every tracked file (CI)
 *   node scripts/check-confidential.mjs --staged  # files staged for commit (pre-commit hook, .githooks/pre-commit)
 *
 * Fails (exit 1) on:
 *  - paths under docs/, reports/, .internal/ or INTERNAL/;
 *  - document-type files (.md .csv .xlsx .docx .pdf .txt) whose NAME looks internal (pricing, margin, approval pack,
 *    progress, runbook, handover, audit, roadmap, strategy, dashboard config, plan, release checklist);
 *  - any text file containing an internal-document marker (approval markers, internal-only labels, cost assumptions).
 * Allowed documents: README.md / CHANGELOG.md anywhere, and LICENSE.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const staged = process.argv.includes("--staged");
const files = execFileSync("git", staged ? ["diff", "--cached", "--name-only", "--diff-filter=ACMR"] : ["ls-files"], { encoding: "utf8" })
  .split("\n").map((f) => f.trim()).filter(Boolean);

const BLOCKED_DIRS = /^(docs|reports|\.internal|INTERNAL)\//i;
const DOC_EXT = /\.(md|csv|xlsx|docx|pdf|txt)$/i;
const ALLOWED_DOC = /(^|\/)(README|CHANGELOG|LICENSE)(\.[a-z]+)?$/i;
const INTERNAL_NAME = /(pric(e|ing)|margin|approval[-_ ]?pack|commercial|progress|runbook|handover|audit|roadmap|strategy|dashboard[-_ ]?config|implementation[-_ ]?plan|release[-_ ]?(checklist|report)|fact[-_ ]?check|baseline|credibility)/i;
// markers used in internal documents; split so this file does not flag itself
const MARKERS = [
  ["[NEEDS", " APPROVAL"], ["[PRICE", " —"], ["internal", " — not for publication"], ["INTERNAL", " — NOT FOR PUBLICATION"],
  ["ASSUMPTION", " — owner to replace"], ["Expected gross", " margin"], ["Internal delivery", " cost"],
].map(([a, b]) => a + b);
const TEXT_EXT = /\.(md|mdx|txt|csv|json|html?|ya?ml|mjs|cjs|js|ts|tsx|css|svg|sh|py|xml)$/i;

const problems = [];
for (const f of files) {
  if (f === "scripts/check-confidential.mjs") continue;
  if (BLOCKED_DIRS.test(f)) { problems.push(`${f}: internal folder (keep it in the private workspace)`); continue; }
  if (DOC_EXT.test(f) && !ALLOWED_DOC.test(f) && INTERNAL_NAME.test(f.split("/").pop())) { problems.push(`${f}: internal-looking document name`); continue; }
  if (TEXT_EXT.test(f) && existsSync(f)) {
    let s = "";
    try { s = readFileSync(f, "utf8"); } catch { continue; }
    const hit = MARKERS.find((m) => s.includes(m));
    if (hit) problems.push(`${f}: contains the internal marker "${hit}"`);
  }
}

if (problems.length) {
  console.error("CONFIDENTIALITY CHECK FAILED: this repository is PUBLIC. Remove these from the commit and keep them in the private workspace:");
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log(`Confidentiality check passed (${files.length} ${staged ? "staged" : "tracked"} files).`);
