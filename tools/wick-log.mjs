#!/usr/bin/env node
// ─── wick-log — add a session's note to memory/log.md, and never lose the ones before it ─────────────────────
// memory/log.md is the running record: one short dated note per session, about the person, read whole at the start of
// the next one. One file that holds everything can lose everything in one careless write. In the test of this design a
// model that was free to rewrite the file did so in 3 of 48 histories and lost 23 to 40 notes each time. This can only
// add. Every byte that was in the file is still there afterwards, in order (the `Updated:` date is the one exception),
// and that is checked before the disk is touched.
//
//   node tools/wick-log.mjs add "<topic>" "<bullet>" ["<bullet>" ...]     one note, dated today
//   node tools/wick-log.mjs add "<topic>" -                               bullets from standard input, one per line
//   node tools/wick-log.mjs status                                        how many notes, how long, the newest date
//   node tools/wick-log.mjs import [--dry]                                for a folder from before v3.0.0: one short note
//                                                                         for each file in memory/sessions/
//   --date YYYY-MM-DD    the session's date (add only; default: today, local time)
//   --memory <dir>       the memory folder
//   --dry                print what would be written, write nothing
//
// A note is at most 150 words; a longer one is refused, because the log is only useful while it is short enough to read
// whole. `import` copies the start of each old session file, names the file it came from, and leaves the file where it
// is. It cuts by length, not by judgment: read the result. Running it twice adds nothing the second time.
//
// Zero dependencies. Node >= 18. Exit 0 = written (or shown), 1 = refused and nothing written, 2 = bad usage, or a file
// that cannot be read.
//
// Which folder: --memory <dir>, else WICK_MEMORY, else the memory/ folder beside tools/. Installed as a plugin, tools/ is not
// in the project, so name the project's folder: --memory memory. Without it the note would go to the plugin's own copy.

import fs from 'node:fs';
import path from 'node:path';
import { MEM as BESIDE } from './wick-recall.mjs';

const MAX_WORDS = 150;
const IMPORT_WORDS = 120;
const LARGE_KB = 60;        // the test's logs reached 47 KB over 42 to 55 sessions; past this nothing has been measured
const usage = 'usage: node tools/wick-log.mjs add "<topic>" "<bullet>" ["<bullet>" ...] [--date YYYY-MM-DD] [--memory <dir>] [--dry]\n' +
              '       node tools/wick-log.mjs add "<topic>" -      (bullets from standard input)\n' +
              '       node tools/wick-log.mjs status\n' +
              '       node tools/wick-log.mjs import [--dry]';
const die = (code, msg) => { console.error(`wick-log: ${msg}`); process.exit(code); };

const args = process.argv.slice(2);
const flag = (f) => { const i = args.indexOf(f); if (i !== -1) { args.splice(i, 1); return true; } return false; };
const opt = (f) => { const i = args.indexOf(f); if (i === -1) return null; const v = args[i + 1] ?? ''; args.splice(i, 2); return v; };
if (flag('--help') || flag('-h')) { console.log(usage); process.exit(0); }
const dry = flag('--dry');
const dateArg = opt('--date');
const memArg = opt('--memory');
if (memArg === '') die(2, `--memory needs a folder\n${usage}`);
const MEM = memArg ? path.resolve(memArg) : BESIDE;
const cmd = args.shift();
const unknown = args.filter((a) => /^--[A-Za-z][\w-]*$/.test(a));
if (unknown.length) die(2, `unknown flag: ${unknown.join(' ')}\n${usage}`);
if (!['add', 'status', 'import'].includes(cmd)) die(2, cmd ? `unknown command: ${cmd}\n${usage}` : usage);
if (cmd !== 'add' && args.length) die(2, `${cmd} takes no text\n${usage}`);
if (cmd !== 'add' && dateArg !== null) die(2, `--date belongs to add\n${usage}`);
if (cmd === 'status' && dry) die(2, `--dry belongs to add and import\n${usage}`);

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const wordCount = (s) => s.trim().split(/\s+/).filter(Boolean).length;

if (!fs.existsSync(MEM)) die(2, `cannot read ${MEM}: memory is UNREACHABLE. Nothing was written.`);
const LOG = path.join(MEM, 'log.md');
const IDX = path.join(MEM, 'index.md');
const exists = fs.existsSync(LOG);
const EMPTY = `# Log\n\n*Updated: ${today} · first written ${today}*\n\nOne short note per session, oldest first. Read it whole: it is short on purpose.\n`;
const before = exists ? fs.readFileSync(LOG, 'utf8') : EMPTY;
const EOL = before.includes('\r\n') ? '\r\n' : '\n';

// A note is a `## YYYY-MM-DD: topic` heading outside an HTML comment (the template's example is not a note).
const HEAD = /^#{2,3}\s+(\d{4}-\d{2}-\d{2})\s*[:—–-]\s*(.*)$/;
function notes(text) {
  const out = [];
  let comment = false, at = 0;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (!comment && line.trimStart().startsWith('<!--')) comment = true;
    const m = comment ? null : line.match(HEAD);
    if (m) out.push({ date: m[1], topic: m[2].trim(), at });
    if (comment && line.includes('-->')) comment = false;
    at += raw.length + 1;
  }
  return out;
}

// ─── the only two ways text gets in: at the end, or (import) before the first later note ───────────────────────
const STAMP = /^(\*Updated:\s*)(\d{4}-\d{2}-\d{2})(.*\*\s*)$/m;
const blank = (s) => s.replace(STAMP, (_, a, __, c) => `${a}D${c}`);

function insert(text, at, block) {
  const head = text.slice(0, at), tail = text.slice(at);
  const gap = !head || head.endsWith(EOL + EOL) ? '' : head.endsWith(EOL) ? EOL : EOL + EOL;
  const piece = gap + block + EOL + (tail ? EOL : '');
  return { text: head + piece + tail, at, piece };
}

// Take the new pieces out again: what is left must be the file as it was. Then write to a temporary file and rename, so
// a crash leaves the old file or the new one, never half of one.
function save(text, added) {
  let undo = text;
  for (const a of [...added].reverse()) {
    if (undo.slice(a.at, a.at + a.piece.length) !== a.piece) die(1, 'the new note is not where it was put. Nothing was written.');
    undo = undo.slice(0, a.at) + undo.slice(a.at + a.piece.length);
  }
  if (undo !== before) die(1, 'adding this would change what the log already says. Nothing was written.');
  const st = text.match(STAMP);
  const was = st?.[2];
  const out = st && was < today ? text.replace(STAMP, (_, a, __, c) => a + today + c) : text;
  if (blank(out) !== blank(text)) die(1, 'moving the date would change the log. Nothing was written.');
  if (dry) return;
  const tmp = `${LOG}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, out);
  fs.renameSync(tmp, LOG);
  // The index row moves with the stamp only if it agreed with it. A row that already disagreed is drift for
  // wick-freshness-audit to report.
  if (was && was < today && fs.existsSync(IDX)) {
    const idx = fs.readFileSync(IDX, 'utf8');
    const next = idx.replace(new RegExp(`^(\\s*[-*]\\s*\\[[^\\]]+\\]\\((?:\\./)?log\\.md\\).*\\()${was}(\\)\\s*)$`, 'm'), `$1${today}$2`);
    if (next !== idx) fs.writeFileSync(IDX, next);
  }
  if (!exists && !(fs.existsSync(IDX) && /\]\((?:\.\/)?log\.md\)/.test(fs.readFileSync(IDX, 'utf8')))) {
    console.log('  memory/index.md has no row for log.md. Add one: - [log](log.md) — the running record, one short note per session (' + today + ')');
  }
}

const sizeLine = (text) => {
  const kb = Buffer.byteLength(text) / 1024;
  return kb > LARGE_KB
    ? `The log is ${Math.round(kb)} KB. This design was tested up to about 50 sessions and 47 KB. Consider moving the oldest year to memory/log-<year>.md, with its own row in memory/index.md.`
    : '';
};

if (cmd === 'status') {
  if (!exists) { console.log('wick-log: no log yet (memory/log.md). The first `add` makes it.'); process.exit(0); }
  const n = notes(before);
  console.log(`wick-log: ${n.length} note${n.length === 1 ? '' : 's'}, ${Math.max(1, Math.round(Buffer.byteLength(before) / 1024))} KB` +
              (n.length ? `, newest ${n.map((x) => x.date).sort().at(-1)}` : ''));
  const big = sizeLine(before);
  if (big) console.log(`  ${big}`);
  process.exit(0);
}

if (cmd === 'add') {
  const [topic, ...given] = args;
  const raw = given.length === 1 && given[0] === '-' ? fs.readFileSync(0, 'utf8').split(/\r?\n/) : given.flatMap((b) => b.split(/\r?\n/));
  const bullets = raw.map((b) => b.trim().replace(/^[-*]\s+/, '')).filter(Boolean);
  if (!topic?.trim() || topic === '-' || !bullets.length) die(2, `give a topic and at least one bullet\n${usage}`);
  if (/[\r\n]/.test(topic)) die(2, 'the topic is one line');
  const date = dateArg ?? today;
  if (!isDate(date)) die(2, `--date must be YYYY-MM-DD (got "${date}")`);
  if (date > today) die(1, `${date} is in the future. A note records a session that happened.`);
  if (bullets.some((b) => /^#{1,6}\s/.test(b) || /<!--|-->/.test(b))) die(1, 'a bullet cannot hold a heading or an HTML comment: it would split the log. Reword it.');
  const n = wordCount(topic) + bullets.reduce((s, b) => s + wordCount(b), 0);
  if (n > MAX_WORDS) die(1, `the note is ${n} words; the most is ${MAX_WORDS}. Keep what will matter in a later session.`);
  const block = [`## ${date}: ${topic.trim()}`, ...bullets.map((b) => `- ${b}`)].join(EOL);
  const open = before.lastIndexOf('<!--') > before.lastIndexOf('-->');
  if (open) die(1, 'memory/log.md ends inside an HTML comment, so a new note would be hidden. Close the comment first.');
  const put = insert(before, before.length, block);
  save(put.text, [put]);
  console.log(`wick-log${dry ? ' --dry (nothing written)' : ''}: note ${notes(put.text).length}, ${n} words\n`);
  console.log(block.split(EOL).map((l) => `    ${l}`).join('\n'));
  const last = notes(before).map((x) => x.date).sort().at(-1);
  if (last && last > date) console.log(`\n  This note is dated ${date}, before the newest one (${last}). It was added at the end.`);
  const big = sizeLine(put.text);
  if (big) console.log(`\n  ${big}`);
  process.exit(0);
}

// ─── import: a folder from before v3.0.0 ───────────────────────────────────────────────────────────────────────
const DIR = path.join(MEM, 'sessions');
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.md')).sort() : [];
if (!files.length) { console.log('wick-log: no files in memory/sessions/. Nothing to import.'); process.exit(0); }
let text = before;
const added = [], skipped = [];
for (const f of files) {
  if (before.includes(`(sessions/${f})`)) { skipped.push([f, 'already in the log']); continue; }
  const m = f.match(/^(\d{4}-\d{2}-\d{2})[-_ ]?(.*)\.md$/);
  if (!m || !isDate(m[1])) { skipped.push([f, 'its name does not start with a date']); continue; }
  const body = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)
    .map((l) => l.trim()).filter((l) => l && !/^#\s/.test(l) && !/^\*Updated:/.test(l) && !/^[-*_]{3,}$/.test(l));
  const bullets = [];
  let left = IMPORT_WORDS;
  for (const l of body) {
    const clean = l.replace(/^#{2,6}\s+/, '').replace(/^(?:[-*+]|\d+\.)\s+/, '').trim();
    if (!clean) continue;
    const w = clean.split(/\s+/);
    if (w.length > left) { if (left >= 8) bullets.push(w.slice(0, left).join(' ') + ' …'); break; }
    bullets.push(clean);
    left -= w.length;
    if (left < 8) break;
  }
  if (!bullets.length) { skipped.push([f, 'it holds no text']); continue; }
  const topic = (m[2] || 'session').replace(/[-_]+/g, ' ').trim() || 'session';
  const block = [`## ${m[1]}: ${topic}`, ...bullets.map((b) => `- ${b}`), `- The whole summary: [${f}](sessions/${f})`].join(EOL);
  const later = notes(text).find((x) => x.date > m[1]);
  const put = insert(text, later ? later.at : text.length, block);
  text = put.text;
  // Insertions are undone last first, so each remembers where it stood when it was made.
  added.push(put);
}
if (added.length) save(text, added);
console.log(`wick-log import${dry ? ' --dry (nothing written)' : ''}: ${added.length} note${added.length === 1 ? '' : 's'} added from memory/sessions/, ${skipped.length} file${skipped.length === 1 ? '' : 's'} skipped`);
for (const [f, why] of skipped) console.log(`  skipped ${f}: ${why}`);
if (added.length) console.log('  Each note is the start of the old summary, cut by length. The old files were not touched. Read the log and correct it.');
const big = sizeLine(text);
if (big) console.log(`  ${big}`);
