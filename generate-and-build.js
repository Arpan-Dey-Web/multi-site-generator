#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const fse = require("fs-extra");
const { parse } = require("csv-parse/sync");
const { execSync } = require("child_process");

const ROOT = process.cwd();
const CSV = path.join(ROOT, "websites.csv");
const TEMPLATE = path.join(ROOT, "template");
const SITES = path.join(ROOT, "sites");
const OUT = path.join(ROOT, "build");

if (!fs.existsSync(CSV)) {
  console.error("Error: websites.csv not found in", ROOT);
  process.exit(1);
}

const text = fs.readFileSync(CSV, "utf8");
const records = parse(text, { columns: true, skip_empty_lines: true });

fse.ensureDirSync(SITES);
fse.ensureDirSync(OUT);

function replacePlaceholdersInFile(filePath, row) {
  let content = fs.readFileSync(filePath, "utf8");

  // Replace [[ a | b | c ]] -> first option trimmed (Quick)
  content = content.replace(/\[\[\s*([^\]]+)\s*\]\]/g, (_, inner) => {
    const opts = inner
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    return opts.length ? opts[0] : inner;
  });

  // Replace {{ phone }} and {{ address }}
  content = content.replace(/\{\{\s*phone\s*\}\}/g, row.phone || "");
  // replace newline in address with comma+space for inline rendering
  const addr = (row.address || "").replace(/\r?\n/g, ", ");
  content = content.replace(/\{\{\s*address\s*\}\}/g, addr);

  // Replace __TITLE__ and __DESCRIPTION__ in index.html
  content = content.replace(/__TITLE__/g, row.title || "");
  content = content.replace(/__DESCRIPTION__/g, row.description || "");

  fs.writeFileSync(filePath, content, "utf8");
}

function walkAndReplace(dir, row) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      walkAndReplace(p, row);
      continue;
    }
    replacePlaceholdersInFile(p, row);
  }
}

for (const r of records) {
  const domain = r.domain.trim();
  const siteDir = path.join(SITES, domain);

  // remove existing, then copy template
  fse.removeSync(siteDir);
  fse.copySync(TEMPLATE, siteDir);

  // replace placeholders in the copied site
  walkAndReplace(siteDir, r);

  // install & build inside siteDir
  console.log("--- Building site:", domain);
  try {
    execSync("npm install", { cwd: siteDir, stdio: "inherit" });
    execSync("npm run build", { cwd: siteDir, stdio: "inherit" });
  } catch (err) {
    console.error("Build failed for", domain, err);
    process.exit(1);
  }

  // move dist to root build/<domain>
  const dist = path.join(siteDir, "dist"); // vite default
  const target = path.join(OUT, domain);
  fse.removeSync(target);
  fse.moveSync(dist, target);
  console.log("-> output at", target);
}

console.log("ALL SITES GENERATED ✔");
