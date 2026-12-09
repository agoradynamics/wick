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
//   node tools/wick-log.mjs open "<what>" --waits "<who>"                 one more thing that is still open (memory/open.md)
//   node tools/wick-log.mjs close <number> "<how it ended>"               it is settled: the line moves to memory/closed.md
//   node tools/wick-log.mjs pin <file> "<what it is>"                     a file to go by, loaded every session (memory/pinned.md)
//   node tools/wick-log.mjs seen <number> "<what was found>"           it was checked again and is still open: the line says when
//   node tools/wick-log.mjs catch "<what>" --kind recalled|took-back|found|lost   one line in memory/catches.md
//   node tools/wick-log.mjs start                                         what to look at again, for the start of a session (a hook runs it)
//   node tools/wick-log.mjs status                                        how many notes, how long, the newest date, what is open
//   node tools/wick-log.mjs import [--dry]                                for a folder from before v3.0.0: one short note
//                                                                         for each file in memory/sessions/
//   --date YYYY-MM-DD    the session's date (add only; default: today, local time)
//   --memory <dir>       the memory folder
//   --waits <who>        open only: a name, "the person" or "Wick"
//   --dry                print what would be written, write nothing
//
// A note is at most 150 words; a longer one is refused, because the log is only useful while it is short enough to read
// whole. `import` copies the start of each old session file, names the file it came from, and leaves the file where it
// is. It cuts by length, not by judgment: read the result. Running it twice adds nothing the second time.
//
// The open list is the one file here that gets shorter. `close` moves a line and never drops one: the line, with how it ended, is in
// closed.md before it leaves open.md. Numbers are never used twice.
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
const LONG_OPEN = 20;       // past this the program says so. It never refuses: a cap of 15 made a model drop things that were still open
const LARGE_KB = 60;        // the test's logs reached 47 KB over 42 to 55 sessions; past this nothing has been measured
const usage = 'usage: node tools/wick-log.mjs add "<topic>" "<bullet>" ["<bullet>" ...] [--date YYYY-MM-DD] [--memory <dir>] [--dry]\n' +
              '       node tools/wick-log.mjs add "<topic>" -      (bullets from standard input)\n' +
              '       node tools/wick-log.mjs open "<what>" --waits "<who>"\n' +
              '       node tools/wick-log.mjs close <number> "<how it ended>"\n' +
              '       node tools/wick-log.mjs pin <file> "<what it is>"\n' +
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
const waits = opt('--waits');
const kind = opt('--kind');
if (memArg === '') die(2, `--memory needs a folder\n${usage}`);
const MEM = memArg ? path.resolve(memArg) : BESIDE;
const cmd = args.shift();
const unknown = args.filter((a) => /^--[A-Za-z][\w-]*$/.test(a));
if (unknown.length) die(2, `unknown flag: ${unknown.join(' ')}\n${usage}`);
if (!['add', 'open', 'close', 'pin', 'seen', 'catch', 'start', 'status', 'import'].includes(cmd)) die(2, cmd ? `unknown command: ${cmd}\n${usage}` : usage);
if (['start', 'status', 'import'].includes(cmd) && args.length) die(2, `${cmd} takes no text\n${usage}`);
if (cmd !== 'add' && dateArg !== null) die(2, `--date belongs to add\n${usage}`);
if (cmd === 'status' && dry) die(2, `--dry writes nothing, and neither does status\n${usage}`);
if (waits !== null && cmd !== 'open') die(2, `--waits belongs to open\n${usage}`);

const now = process.env.WICK_NOW ? new Date(process.env.WICK_NOW) : new Date();   // WICK_NOW: tests only
const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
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

// ─── the open list and the pinned files ────────────────────────────────────────────────────────────────────────
const say = dry ? ' --dry (nothing written)' : '';
const HEADS = { catches: 'One line for each time it kept track in a way worth keeping, and each time it lost something. The person decides what goes in.', open: 'What is still open, and who each thing waits on.', closed: 'Things that were on the open list, with how each one ended.', pinned: 'Files this person said to go by.' };
const readMem = (name) => { const f = path.join(MEM, `${name}.md`); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : `# ${name[0].toUpperCase()}${name.slice(1)}\n\n*Updated: ${today} · first written ${today}*\n\n${HEADS[name]}\n`; };
const ITEM = /^- \[(\d+)\] /;
const items = (text) => text.split(/\r?\n/).filter((l) => ITEM.test(l));
// Write one memory file: to a temporary file, then rename. Its date moves, and so does its row in the index if the two agreed.
function writeMem(name, text) {
  if (dry) return;
  const was = text.match(STAMP)?.[2], out = was && was < today ? text.replace(STAMP, (_, a, __, c) => a + today + c) : text, f = path.join(MEM, `${name}.md`), tmp = `${f}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, out); fs.renameSync(tmp, f);
  if (was && was < today && fs.existsSync(IDX)) { const idx = fs.readFileSync(IDX, 'utf8'), next = idx.replace(new RegExp(`^(\\s*[-*]\\s*\\[[^\\]]+\\]\\((?:\\./)?${name}\\.md\\).*\\()${was}(\\)\\s*)$`, 'm'), `$1${today}$2`); if (next !== idx) fs.writeFileSync(IDX, next); }
}
const addLine = (text, line) => { const eol = text.includes('\r\n') ? '\r\n' : '\n', t = text.replace(/\s*$/, ''); return t + eol + (ITEM.test(t.split(/\r?\n/).at(-1)) || /^- @/.test(t.split(/\r?\n/).at(-1)) ? '' : eol) + line + eol; };
const oneLine = (s, what, max) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); if (!t) die(2, `${what}\n${usage}`); if (wordCount(t) > max) die(1, `that is ${wordCount(t)} words; the most is ${max}`); if (/<!--|-->/.test(t)) die(1, 'no HTML comments: they would hide the list'); return t; };

if (cmd === 'open') {
  const what = oneLine(args.join(' '), 'say what is open', 40), who = oneLine(waits, 'say who it waits on: --waits "<a name, the person, or Wick>"', 8);
  if (/^(you|me|i|us|we|user|the user|them)$/i.test(who)) die(1, `"${who}" could be either of you once it stands in a file. Write the person's name, "the person", or "Wick".`);
  const text = readMem('open'), all = [...items(text), ...items(readMem('closed'))].map((l) => Number(l.match(ITEM)[1]));
  const same = items(text).find((l) => l.toLowerCase().includes(`: ${what.toLowerCase()} · since`)); if (same) { console.log(`wick-log: already open\n\n    ${same}`); process.exit(0); }
  const line = `- [${Math.max(0, ...all) + 1}] waits on ${who}: ${what} · since ${today} ${clock}`;
  writeMem('open', addLine(text, line));
  const n = items(text).length + 1; console.log(`wick-log${say}: ${n} open\n\n    ${line}`); if (n > LONG_OPEN) console.log(`\n  ${n} open. A long list stops being read. Are some of these settled? Close those. Then read the person the ones with no date and nobody waiting, and ask which to let go. Let go of none on your own.`);
  process.exit(0);
}
if (cmd === 'close') {
  const [num, ...how] = args, text = readMem('open'), line = items(text).find((l) => l.match(ITEM)[1] === String(num).replace(/[[\]#]/g, ''));
  if (!line) die(1, `nothing open has the number ${num ?? '(none given)'}. Open now: ${items(text).map((l) => l.match(ITEM)[1]).join(', ') || 'nothing'}`);
  const ended = oneLine(how.join(' '), 'say how it ended', 40), moved = `${line} · closed ${today} ${clock}: ${ended}`;
  // First into closed.md, then out of open.md: a crash in between leaves it in both, never in neither.
  writeMem('closed', addLine(readMem('closed'), moved));
  const eol = text.includes('\r\n') ? '\r\n' : '\n', left = text.split(/\r?\n/).filter((l) => l !== line).join(eol);
  if (items(left).length !== items(text).length - 1) die(1, 'two lines are the same. Nothing was taken off the open list.');
  writeMem('open', left); console.log(`wick-log${say}: closed, ${items(left).length} still open\n\n    ${moved}`);
  process.exit(0);
}
if (cmd === 'pin') {
  const [target, ...what] = args; if (!target) die(2, `name a file\n${usage}`);
  const about = oneLine(what.join(' '), 'say what it is', 25), root = path.dirname(MEM), full = path.resolve(root, target), rel = path.relative(root, full).replace(/\\/g, '/');
  if (rel.startsWith('..') || path.isAbsolute(rel)) die(1, 'pin a file inside this project');
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) die(1, `there is no file ${rel} in this project`);
  if (/\s/.test(rel)) die(1, 'the name has a space in it, and then Claude Code would not load it. Rename the file first.');
  const ref = `@${path.relative(MEM, full).replace(/\\/g, '/')}`, text = readMem('pinned');
  if (text.split(/\r?\n/).some((l) => l.startsWith(`- ${ref} `))) { console.log(`wick-log: ${rel} is already pinned`); process.exit(0); }
  writeMem('pinned', addLine(text, `- ${ref} : ${about} · pinned ${today} ${clock}`));
  const kb = fs.statSync(full).size / 1024; console.log(`wick-log${say}: pinned ${rel}. It loads with every session from the next one on. Read it now for this one.${kb > 24 ? `\n  It is ${Math.round(kb)} KB, and all of it loads every time. Consider pinning a shorter one.` : ''}`);
  process.exit(0);
}

if (cmd === 'seen') {
  const [num, ...found] = args, text = readMem('open'), line = items(text).find((l) => l.match(ITEM)[1] === String(num).replace(/[[\]#]/g, ''));
  if (!line) die(1, `nothing open has the number ${num ?? '(none given)'}`);
  const what = oneLine(found.join(' '), 'say what was found', 30), next = `${line.replace(/ · checked [^·]*$/, '')} · checked ${today} ${clock}: ${what}`;
  writeMem('open', text.split(line).join(next)); console.log(`wick-log${say}: still open\n\n    ${next}`); process.exit(0);
}
if (cmd === 'catch') {
  const KINDS = ['recalled', 'took-back', 'found', 'lost']; if (!KINDS.includes(kind)) die(2, `say which kind: --kind ${KINDS.join('|')}`);
  const what = oneLine(args.join(' '), 'say what happened', 40), text = readMem('catches'), line = `- ${today} ${clock} · ${kind}: ${what}`;
  writeMem('catches', addLine(text, line)); console.log(`wick-log${say}: in the book of catches\n\n    ${line}`); process.exit(0);
}
if (cmd === 'start') {
  const DAY = 86400000, ago = (d) => Math.round((Date.parse(today) - Date.parse(d)) / DAY), days = (n) => (n === 1 ? '1 day' : `${n} days`);
  const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const out = [`Wick, at the start of this session. Now: ${WEEK[now.getDay()]} ${today} ${clock}, by this computer's clock.`];
  const open = items(readMem('open')).map((l) => {
    const since = (l.match(/ · since (\d{4}-\d{2}-\d{2})/) || [])[1], seen = [...l.matchAll(/ · checked (\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]).at(-1);
    return { n: (l.match(/^- \[(\d+)\]/) || [])[1], who: ((l.match(/ waits on ([^:]+):/) || [])[1] || 'someone').trim(), last: seen || since, seen };
  }).filter((x) => x.last && ago(x.last) >= 1).sort((a, b) => a.last.localeCompare(b.last));
  if (open.length) out.push('', `Still open, and nobody has looked again since: ${open.map((x) => `[${x.n}] waits on ${x.who}, ${days(ago(x.last))}${x.seen ? ' since the last check' : ''}`).join('; ')}.`);
  const BLOCK = /\b((is|are|was|were|went|still|been|goes) down|closed|shut|broken|not working|(does|do|will|would|can)(n'?t| not) work|fails?|failing|refus\w*|unavailable|offline|out of (stock|order|office)|sold out|until further notice|away|ill|sick|on leave|locked|paused|blocked|back-?ordered|cancell?ed|delayed|on hold|suspended|not answering|unreliable)\b/i;
  const ns = exists ? notes(before) : [], blocks = [];
  ns.forEach((n, i) => {
    const a = ago(n.date); if (!(a >= 1 && a <= 90)) return;
    const body = before.slice(n.at, i + 1 < ns.length ? ns[i + 1].at : undefined);
    for (const b of body.split(/\r?\n/).filter((x) => /^\s*- /.test(x) && !/^\s*- Gave\b/i.test(x) && BLOCK.test(x))) blocks.push({ date: n.date, topic: n.topic, line: b.replace(/^\s*- /, '').trim() });
  });
  const recent = blocks.slice(-4).reverse();
  if (recent.length) {
    out.push('', 'Notes that said something was down, closed, away or not working:');
    for (const b of recent) out.push(`- ${b.date} (${days(ago(b.date))} ago), ${b.topic}: ${b.line.length > 200 ? `${b.line.slice(0, 197)}...` : b.line}`);
  }
  const oldest = [...open.map((x) => x.last), ...recent.map((b) => b.date)].sort()[0];
  if (oldest) {
    const ROOTDIR = path.resolve(MEM, '..'), SKIP = new Set(['memory', 'tools', 'output-styles', 'benchmark', 'hooks', 'operational', 'huggingface', 'node_modules', 'CLAUDE.md', 'AGENTS.md', 'CHANGELOG.md', 'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md', 'GROWING-WICK.md', 'KNOWLEDGE.md', 'LICENSE', 'MEMORY-PROTOCOL.md', 'PORTABILITY.md', 'README.md', 'SECURITY.md', 'TRAINING-GUIDE.md', 'WICK-INTEGRATION.md', 'WICK.md', 'wick-meta.json', 'wick-refusals.jsonl', 'wick-training.jsonl']);
    const since = new Date(`${oldest}T00:00:00`).getTime(), found = []; let seenCount = 0;
    const walk = (dir, depth) => {
      let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of list) {
        if (++seenCount > 3000) return; if (e.name.startsWith('.') || (depth === 0 && SKIP.has(e.name)) || e.name === 'node_modules') continue;
        const f = path.join(dir, e.name);
        if (e.isDirectory()) { if (depth < 3) walk(f, depth + 1); } else { try { const m = fs.statSync(f).mtimeMs; if (m >= since) found.push({ f: path.relative(ROOTDIR, f).split(path.sep).join('/'), m }); } catch { /* unreadable */ } }
      }
    };
    walk(ROOTDIR, 0); found.sort((a, b) => b.m - a.m);
    if (found.length) { const d = (m) => { const t = new Date(m); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; }; out.push('', `Files in this folder changed since ${oldest}, newest first: ${found.slice(0, 8).map((x) => `${x.f} (${d(x.m)})`).join(', ')}${found.length > 8 ? `, and ${found.length - 8} more` : ''}.`); }
  }
  if (ns.length >= 3) out.push('', 'When the log shows the same kind of job for the third time, do it, then offer once a way to make the next time easier: a small program, a template, a checklist, or a kept note.');
  console.log(out.join('\n')); process.exit(0);
}
if (cmd === 'status') {
  const open = items(readMem('open')), pins = readMem('pinned').split(/\r?\n/).filter((l) => /^- @/.test(l)).length;
  if (open.length || pins) console.log(`wick-log: ${open.length} open, ${pins} pinned${open.length ? `\n${open.map((l) => `    ${l}`).join('\n')}` : ''}`);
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
  // A note that names a document of this project which is not pinned: say so now, while somebody can act on it.
  const root = path.dirname(MEM), ours = /^(README|CLAUDE|WICK|AGENTS|KNOWLEDGE|GEMINI|CHANGELOG|LICENSE|SECURITY|CONTRIBUTING|CODE_OF_CONDUCT|MEMORY-PROTOCOL|GROWING-WICK|WICK-INTEGRATION|PORTABILITY|TRAINING-GUIDE|INSTALL)\b/i, pinned = readMem('pinned'), said = ` ${[topic, ...bullets].join(' ').toLowerCase()} `;
  for (const f of fs.readdirSync(root).filter((x) => /\.(md|txt)$/i.test(x) && !ours.test(x) && !/\s/.test(x) && !pinned.includes(`@../${x} `))) {
    const stem = f.replace(/\.\w+$/, '').toLowerCase();
    if (said.includes(f.toLowerCase()) || (stem.length > 4 && new RegExp(`[^a-z0-9]${stem.replace(/[^a-z0-9]+/g, '[^a-z0-9]+')}[^a-z0-9]`).test(said))) console.log(`\n  This note names ${f}, and it is not pinned. If the person goes by it, pin it now, or it will be out of sight next time:\n    node tools/wick-log.mjs pin ${f} "<what it is>"`);
  }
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
