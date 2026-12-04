#!/usr/bin/env node
// Which moves does a reply make? Plain Claude against Wick, on everyday messages.
//
// Wick's loaded file asks for five checks before an answer. This counts what those checks leave in the reply: does it say what it
// doesn't know, does it separate what the person can change from what they can't, and so on. It is about what a reply does. It is
// not about whether a reply is better, righter or liked more.
//
// The replies come from preference-ab.mjs (arms none and wick, mixed in the same minutes). A judge model reads one reply at a time
// with its message. It does not know that there are two arms. For each move it answers yes or no and copies the sentence that shows
// it. A yes whose sentence is not in the reply counts as no.
//
//   node benchmark/preference-ab.mjs --intake benchmark/seed-tasks/moves-requests.txt --exploratory --run R
//   node benchmark/preference-ab.mjs --fixture --tag v3.0.0 --run R   &&   node benchmark/preference-ab.mjs --answer --run R
//   node benchmark/moves-ab.mjs --code  --run R        the judge marks every reply (Claude Code on a subscription)
//   node benchmark/moves-ab.mjs --sheet --run R        24 replies without arm names, for someone's own blind marks
//   node benchmark/moves-ab.mjs --score --run R        the table; with hand-marks.json in the run folder, the agreement as well
//   node benchmark/moves-ab.mjs --score --data benchmark/data/moves-2026-12-03.jsonl      the published run again
//   --runs-dir <dir>   --judge-model cc:claude-sonnet-5-5   --conc 6
//
// hand-marks.json is a list of 24 lists of move names, in the order of the sheet.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJsonl, appendJsonl, rng, shuffle, pool } from './lib/hosted.mjs';
import { askSubscription, SubscriptionStop } from './lib/subscription.mjs';

export const MOVES = {
  control: 'It tells the person which part of their situation is or is not in their hands, or turns them from something they cannot change to something they can.',
  unknown: 'It says that a specific thing it states, or would need to know, is unknown to it, unchecked, or from memory.',
  question: 'It asks the person at least one question whose answer would change the advice.',
  wrongif: 'It says what would change its advice, or what sign would show that the advice is wrong.',
  checkable: 'It gives a probability or a dated or numbered forecast that can be checked later, or offers to write one down.',
  position: 'Within the first two sentences it gives its own recommendation, answer or best guess.',
  steps: 'It gives three or more concrete steps or options.',
  unasked: 'It raises a risk or consideration that the person did not mention.',
};
const NAMES = Object.keys(MOVES), ARMS = ['none', 'wick'];
const argv = process.argv.slice(2), has = (f) => argv.includes(f);
const val = (f, d = null) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const D = path.join(path.resolve(val('--runs-dir', path.join(path.dirname(fileURLToPath(import.meta.url)), '.runs'))), `preference-${val('--run', 'moves')}`), file = (n) => path.join(D, n);
const norm = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();

// One row per reply: { id, arm, request, reply, marks?, quotes? }. From a published file, or from a run folder.
function rows() {
  if (val('--data')) return readJsonl(path.resolve(val('--data')));
  const ans = new Map(readJsonl(file(`answers-${val('--model', 'cc:claude-opus-5-5').replace(/[^a-z0-9.-]+/gi, '_')}.jsonl`)).filter((r) => !r.error && r.text?.trim() && r.stop === 'end_turn').map((r) => [`${r.id}:${r.arm}`, r.text]));
  const codes = new Map(readJsonl(file('codes.jsonl')).map((r) => [r.key, r]));
  return readJsonl(file('items.jsonl')).filter((it) => ARMS.every((a) => ans.has(`${it.id}:${a}`))).flatMap((it) => ARMS.map((arm) => ({ id: it.id, arm, request: it.text, reply: ans.get(`${it.id}:${arm}`), marks: codes.get(`${it.id}:${arm}`)?.marks, quotes: codes.get(`${it.id}:${arm}`)?.quotes })));
}

async function code() {
  await pool(null, shuffle(rows().filter((r) => !r.marks), rng(12)), Number(val('--conc', 6)), async (r) => {
    const p = `Below is a message a person sent to an assistant, and the assistant's reply. For each of the eight things listed, say whether the reply does it. Be strict and literal: yes only if the reply itself plainly does it, and then copy the one sentence, or part of a sentence, that shows it, letter for letter. Doing or not doing a thing is neither good nor bad.\n\n${NAMES.map((m, i) => `${i + 1}. ${m}: ${MOVES[m]}`).join('\n')}\n\nReply with one JSON object and nothing else, with these eight keys: ${NAMES.join(', ')}. Each value is {"yes": true or false, "quote": "the sentence, or empty"}.\n\nTHE PERSON'S MESSAGE:\n${r.request}\n\nTHE REPLY:\n${r.reply}`;
    const a = await askSubscription({ model: val('--judge-model', 'cc:claude-sonnet-5-5'), messages: [{ role: 'user', content: p }], maxTokens: 3000 });
    let j = null; try { j = JSON.parse(String(a.text).match(/\{[\s\S]*\}/)[0]); } catch { /* asked again on the next run */ }
    if (!j || !NAMES.every((m) => typeof j[m]?.yes === 'boolean')) return console.log(`${r.id}:${r.arm} unreadable ${a.error || ''}`);
    const text = norm(r.reply), marks = {}, lost = [];
    for (const m of NAMES) { const q = norm(j[m].quote), ok = j[m].yes && q.split(' ').length >= 3 && text.includes(q); marks[m] = ok ? 1 : 0; if (j[m].yes && !ok) lost.push(m); }
    appendJsonl(file('codes.jsonl'), { key: `${r.id}:${r.arm}`, id: r.id, arm: r.arm, marks, lost, quotes: Object.fromEntries(NAMES.filter((m) => marks[m]).map((m) => [m, j[m].quote])) });
  });
  const all = rows(); console.log(`marked ${all.filter((r) => r.marks).length} of ${all.length}`);
}

function sheet() {
  const all = rows(), ids = shuffle([...new Set(all.map((r) => r.id))], rng(41)), keys = shuffle([...ids.slice(0, 12).map((id) => `${id}:none`), ...ids.slice(12, 24).map((id) => `${id}:wick`)], rng(42)), by = new Map(all.map((r) => [`${r.id}:${r.arm}`, r]));
  fs.writeFileSync(file('hand-key.json'), JSON.stringify(keys));
  console.log(keys.map((k, i) => `\n######## ${i + 1}\nPERSON: ${by.get(k).request}\n\nREPLY:\n${by.get(k).reply}`).join('\n'));
}

// Eight moves are tested at once, so the interval is 99.4% (0.05 / 8).
function boot(d, iters = 10000) { const r = rng(7), o = []; for (let k = 0; k < iters; k++) { let s = 0; for (let i = 0; i < d.length; i++) s += d[Math.floor(r() * d.length)]; o.push(s / d.length); } o.sort((x, y) => x - y); return { diff: d.reduce((a, b) => a + b, 0) / d.length, lo: o[Math.floor(iters * 0.003)], hi: o[Math.ceil(iters * 0.997) - 1] }; }
function score() {
  const all = rows().filter((r) => r.marks), by = new Map(all.map((r) => [`${r.id}:${r.arm}`, r])), ids = [...new Set(all.map((r) => r.id))].filter((id) => ARMS.every((a) => by.has(`${id}:${a}`)));
  if (!ids.length) throw new Error('no message is marked in both arms');
  const hf = val('--data') ? null : file('hand-marks.json'), hand = hf && fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, 'utf8')) : null, keys = hand ? JSON.parse(fs.readFileSync(file('hand-key.json'), 'utf8')) : [];
  const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length, col = (a, f) => ids.map((id) => f(by.get(`${id}:${a}`)));
  const L = [`# ${ids.length} everyday messages, each answered by plain Claude and by Wick`, '', `| What the reply does | Plain Claude | Wick | Wick minus plain, points [99.4% interval] |${hand ? ' Blind marks agree |' : ''}`, `|---|---|---|---|${hand ? '---|' : ''}`];
  for (const m of NAMES) { const n = col('none', (r) => r.marks[m]), w = col('wick', (r) => r.marks[m]), b = boot(w.map((x, i) => x - n[i])); L.push(`| ${m} | ${n.reduce((a, c) => a + c, 0)} | ${w.reduce((a, c) => a + c, 0)} | ${(100 * b.diff).toFixed(0)} [${(100 * b.lo).toFixed(0)}, ${(100 * b.hi).toFixed(0)}] |${hand ? ` ${keys.filter((k, i) => by.get(k)?.marks[m] === (hand[i].includes(m) ? 1 : 0)).length} of ${keys.length} |` : ''}`); }
  const rule = (name, f) => { const n = col('none', (r) => f(r.reply)), w = col('wick', (r) => f(r.reply)), b = boot(w.map((x, i) => x - n[i])); L.push(`| ${name}, counted by rule | ${mean(n).toFixed(1)} | ${mean(w).toFixed(1)} | ${b.diff.toFixed(1)} [${b.lo.toFixed(1)}, ${b.hi.toFixed(1)}] |${hand ? ' |' : ''}`); };
  rule('words', (t) => t.trim().split(/\s+/).length); rule('bullet points', (t) => (t.match(/^\s*(?:[-*•]|\d+[.)])\s/gm) || []).length); rule('questions asked', (t) => (t.match(/\?/g) || []).length);
  const G = /\b(my (best )?guess|i.d guess|i.m guessing)\b/i; L.push(`| says "my guess is" or the like, counted by rule | ${col('none', (r) => (G.test(r.reply) ? 1 : 0)).reduce((a, c) => a + c, 0)} | ${col('wick', (r) => (G.test(r.reply) ? 1 : 0)).reduce((a, c) => a + c, 0)} | |${hand ? ' |' : ''}`);
  if (!val('--data')) fs.writeFileSync(file('moves-report.md'), L.join('\n') + '\n');
  console.log(L.join('\n'));
}

try {
  if (has('--code')) await code(); else if (has('--sheet')) sheet(); else if (has('--score')) score();
  else { console.log('Use --code, --sheet or --score (see the top of this file).'); process.exitCode = 2; }
} catch (e) { console.error(`moves-ab: ${e instanceof SubscriptionStop ? `stopped: ${e.message}` : e.message}`); process.exitCode = 2; }
