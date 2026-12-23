'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const { check, barcodeProblem, detect } = require('../check.js');
const o = { required: ['sku', 'name'], unique: ['sku'], price: ['price'], barcode: ['barcode'] };
const fx = (n) => path.join(__dirname, 'fixtures', n);

test('valid file, with quoted comma and line break', () => assert.deepEqual(check(fs.readFileSync(fx('good.csv'), 'utf8'), o), { rows: 2, problems: [] }));
test('line numbers count line breaks inside quotes', () => assert.equal(check('sku,n\na,"x\ny"\na,z\n', { unique: ['sku'] }).problems[0].line, 4));
test('finds each problem', () => {
  const m = check(fs.readFileSync(fx('bad.csv'), 'utf8'), o).problems.map((p) => `${p.line} ${p.message}`).join('\n');
  for (const x of ['2 "price" value "12,50"', 'expected 1', '3 "name" is empty', 'already used on line 2', '"-3"', 'scientific notation', '4 Row has 3 fields']) assert.ok(m.includes(x), x + '\n' + m);
});
test('barcodes', () => {
  for (const x of ['4006381333931', '036000291452', '96385074', '10614141000415']) assert.equal(barcodeProblem(x), '', x);
  assert.match(barcodeProblem('123'), /3 digits/);
});
test('empty, unclosed, missing column, CRLF, BOM', () => {
  assert.match(check('').problems[0].message, /empty/);
  assert.match(check('a\n"x').problems[0].message, /never closed/);
  assert.match(check('a\n1', { required: ['b'] }).problems[0].message, /"b" is missing/);
  assert.equal(check('\uFEFFsku;n\r\n1;2\r\n', { required: ['SKU'] }).problems.length, 0);
  assert.equal(detect('"a,b,c";d\n'), ';');
});
test('column named like an object method', () => assert.match(check('a\n1', { required: ['constructor'] }).problems[0]?.message || '', /missing/));
test('action run: annotations, outputs, exit codes', () => {
  const out = path.join(os.tmpdir(), `pcc-${process.pid}`);
  const run = (e) => spawnSync(process.execPath, [path.join(__dirname, '..', 'index.js')], { encoding: 'utf8', env: { INPUT_REQUIRED: 'sku,name', INPUT_UNIQUE: 'sku', INPUT_PRICE: 'price', INPUT_BARCODE: 'barcode', GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: out + 's', ...e } });
  assert.equal(run({ INPUT_FILES: fx('good.csv') }).status, 0);
  const b = run({ INPUT_FILES: path.join(__dirname, 'fixtures', '*.csv') });
  assert.equal(b.status, 1); assert.match(b.stdout, /::error file=.*bad\.csv,line=2::/);
  assert.equal(run({ INPUT_FILES: fx('bad.csv'), 'INPUT_FAIL-ON-PROBLEMS': 'false' }).status, 0);
  assert.equal(run({ INPUT_FILES: fx('none.csv') }).status, 1);
  assert.match(fs.readFileSync(out, 'utf8'), /problems=0\nrows=2/);
  fs.rmSync(out); fs.rmSync(out + 's');
});
