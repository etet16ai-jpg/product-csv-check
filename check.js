'use strict';

// Returns [{ line, cells }]. Handles quoted delimiters, doubled quotes and line breaks inside quotes.
function parse(text, delimiter) {
  const rows = [];
  let cells = [], cell = '', quoted = false, wasQuoted = false, line = 1, start = 1;
  const endRow = () => {
    cells.push(cell);
    if (cells.length > 1 || cell !== '' || wasQuoted) rows.push({ line: start, cells });
    cells = []; cell = ''; wasQuoted = false;
  };
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === '' && !wasQuoted) { quoted = true; wasQuoted = true; }
    else if (c === delimiter) { cells.push(cell); cell = ''; wasQuoted = false; }
    else if (c === '\n') { endRow(); start = line; }
    else cell += c;
  }
  if (quoted) throw new Error(`Line ${start}: a quoted field is never closed`);
  if (cell !== '' || cells.length || wasQuoted) endRow();
  return rows;
}

function detect(text) {
  let quoted = false;
  const n = { ',': 0, ';': 0, '\t': 0 };
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === '\n') break;
    else if (!quoted && c in n) n[c]++;
  }
  return Object.keys(n).reduce((a, b) => (n[b] > n[a] ? b : a));
}

function barcodeProblem(value) {
  if (!/^\d+$/.test(value)) return /e\+?\d+$/i.test(value) ? 'was turned into scientific notation by a spreadsheet' : 'contains characters other than digits';
  if (![8, 12, 13, 14].includes(value.length)) return `has ${value.length} digits; expected 8, 12, 13 or 14`;
  const d = [...value].map(Number), last = d.pop();
  const sum = d.reverse().reduce((s, x, i) => s + x * (i % 2 ? 1 : 3), 0);
  const want = (10 - (sum % 10)) % 10;
  return want === last ? '' : `has check digit ${last}; expected ${want}`;
}

function check(text, o = {}) {
  const { required = [], unique = [], price = [], barcode = [] } = o;
  const problems = [], add = (line, message) => problems.push({ line, message });
  let rows;
  try { rows = parse(text, o.delimiter || detect(text)); } catch (e) { return { rows: 0, problems: [{ line: 1, message: e.message }] }; }
  if (!rows.length) return { rows: 0, problems: [{ line: 1, message: 'The file is empty' }] };
  const head = rows.shift(), names = head.cells.map((x) => x.trim()), at = Object.create(null);
  names.forEach((n, i) => { const k = n.toLowerCase(); if (n && k in at) add(head.line, `Column "${n}" appears more than once`); else at[k] = i; });
  const pick = (list) => list.filter((n) => n.toLowerCase() in at);
  for (const n of new Set([...required, ...unique, ...price, ...barcode])) if (!(n.toLowerCase() in at)) add(head.line, `Column "${n}" is missing`);
  const R = pick(required), U = pick(unique), P = pick(price), B = pick(barcode), seen = U.map(() => new Map());
  for (const { line, cells } of rows) {
    if (cells.length !== names.length) add(line, `Row has ${cells.length} fields; the header has ${names.length}`);
    const get = (n) => (cells[at[n.toLowerCase()]] || '').trim();
    for (const n of R) if (!get(n)) add(line, `"${n}" is empty`);
    U.forEach((n, i) => {
      const v = get(n); if (!v) return;
      if (seen[i].has(v)) add(line, `"${n}" value "${v}" already used on line ${seen[i].get(v)}`); else seen[i].set(v, line);
    });
    for (const n of P) { const v = get(n); if (v && !/^\d+(\.\d+)?$/.test(v)) add(line, `"${n}" value "${v}" is not a plain number of zero or more`); }
    for (const n of B) { const v = get(n), p = v && barcodeProblem(v); if (p) add(line, `"${n}" value "${v}" ${p}`); }
  }
  return { rows: rows.length, problems };
}

module.exports = { check, parse, detect, barcodeProblem };
