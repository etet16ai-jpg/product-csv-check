'use strict';
const fs = require('fs');
const path = require('path');
const { check } = require('./check.js');

const input = (n) => (process.env[`INPUT_${n.toUpperCase()}`] || '').trim();
const list = (n) => input(n).split(',').map((x) => x.trim()).filter(Boolean);
const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const prop = (s) => esc(s).replace(/:/g, '%3A').replace(/,/g, '%2C');
const cell = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/([\\`*_[\]|])/g, '\\$1').replace(/\s+/g, ' ').slice(0, 300);

function expand(pattern) {
  if (!pattern.includes('*')) return [pattern];
  const dir = path.dirname(pattern);
  if (dir.includes('*')) throw new Error(`"*" is supported in the file name only: ${pattern}`);
  const re = new RegExp('^' + path.basename(pattern).split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && re.test(e.name)).map((e) => path.join(dir, e.name)).sort();
}

function main() {
  const bad = (n) => { throw new Error(`Input "${n}" is not valid`); };
  const delimiter = input('delimiter') === 'tab' ? '\t' : input('delimiter');
  if (delimiter.length > 1) bad('delimiter');
  if (!/^\d+$/.test(input('max-annotations') || '50')) bad('max-annotations');
  const fail = (input('fail-on-problems') || 'true').toLowerCase();
  if (!['true', 'false'].includes(fail)) bad('fail-on-problems');
  const files = [...new Set(input('files').split('\n').map((x) => x.trim()).filter(Boolean).flatMap(expand))];
  if (!files.length) throw new Error('No CSV files matched the "files" input');

  const options = { required: list('required'), unique: list('unique'), price: list('price'), barcode: list('barcode'), delimiter };
  const max = Number(input('max-annotations') || 50), all = [];
  let rows = 0;
  for (const file of files) {
    const r = check(fs.readFileSync(file, 'utf8'), options);
    rows += r.rows;
    for (const p of r.problems) all.push({ file, ...p });
    console.log(`${file.replace(/[\r\n]/g, ' ')}: ${r.rows} rows, ${r.problems.length} problems`);
  }
  for (const p of all.slice(0, max)) console.log(`::error file=${prop(p.file)},line=${p.line}::${esc(p.message)}`);
  if (all.length > max) console.log(`${all.length - max} more problems not shown`);

  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `problems=${all.length}\nrows=${rows}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    let md = `### Product CSV Check\n\n${files.length} files, ${rows} rows, ${all.length} problems\n`;
    if (all.length) md += '\n| File | Line | Problem |\n|---|---|---|\n' + all.slice(0, max).map((p) => `| ${cell(p.file)} | ${p.line} | ${cell(p.message)} |`).join('\n') + '\n';
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  }
  if (all.length && fail === 'true') process.exitCode = 1;
}

try { main(); } catch (e) { console.log(`::error::${esc(e.message)}`); process.exitCode = 1; }
