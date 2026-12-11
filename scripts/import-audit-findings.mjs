#!/usr/bin/env node
// Loads the lead auditor's completed findings sheet into lib/audit-findings.ts.
//   node scripts/import-audit-findings.mjs <sheet.csv> --period "January 2025 to December 2026"
// Columns: standard, clause, finding, grade (major|minor|both), count (optional),
// root_cause, fix. Rows starting with "Example only" are skipped. The page
// /answers/common-audit-nonconformities/ appears once READY_AT rows are loaded.
import fs from "node:fs";

const [file, flag, period] = process.argv.slice(2);
if (!file || flag !== "--period" || !period) {
  console.error('Usage: node scripts/import-audit-findings.mjs <sheet.csv> --period "<audit period>"');
  process.exit(1);
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const [header, ...lines] = parseCsv(fs.readFileSync(file, "utf8"));
const col = (name) => {
  const i = header.findIndex((h) => h.trim().toLowerCase() === name);
  if (i < 0) throw new Error(`Missing column "${name}"`);
  return i;
};
const C = { standard: col("standard"), clause: col("clause"), finding: col("finding"), grade: col("grade"), count: col("count"), rootCause: col("root_cause"), fix: col("fix") };
const sentence = (s) => { const t = s.trim(); return t && !/[.!?]$/.test(t) ? `${t}.` : t; };

const findings = [];
lines.forEach((r, n) => {
  if (/^example only/i.test(r[C.finding]?.trim() ?? "")) return;
  const grade = r[C.grade]?.trim().toLowerCase();
  if (!["major", "minor", "both"].includes(grade)) throw new Error(`Row ${n + 2}: grade must be major, minor or both`);
  for (const k of ["standard", "clause", "finding", "rootCause", "fix"]) if (!r[C[k]]?.trim()) throw new Error(`Row ${n + 2}: ${k} is empty`);
  const count = r[C.count]?.trim();
  if (count && !/^\d+$/.test(count)) throw new Error(`Row ${n + 2}: count must be a whole number or blank`);
  findings.push({
    standard: r[C.standard].trim(),
    clause: r[C.clause].trim(),
    finding: sentence(r[C.finding]),
    grade,
    ...(count ? { count: Number(count) } : {}),
    rootCause: sentence(r[C.rootCause]),
    fix: sentence(r[C.fix]),
  });
});

const target = new URL("../lib/audit-findings.ts", import.meta.url);
let src = fs.readFileSync(target, "utf8");
const today = new Date().toISOString().slice(0, 10);
src = src
  .replace(/period: ".*?",/, `period: ${JSON.stringify(period)},`)
  .replace(/updated: ".*?",/, `updated: "${today}",`)
  .replace(/export const AUDIT_FINDINGS: AuditFinding\[\] = \[[\s\S]*?\];/, `export const AUDIT_FINDINGS: AuditFinding[] = ${JSON.stringify(findings, null, 2)};`);
fs.writeFileSync(target, src);
console.log(`Loaded ${findings.length} findings for ${period}. Run npm run test:site, then review the page locally.`);
