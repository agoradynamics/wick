#!/usr/bin/env node
// A draft of the loaded file against the released one: what do the replies look like?
//
// It reads two run folders of preference-ab.mjs that answered the same requests in the same minutes: a base run (arms none
// and wick, with the released files) and a draft run (arm wick, with the draft laid over them). It asks three things:
//   --score      does the machinery show in the replies (level or gate numbers, file names, tools), and how long are they?
//   --coverage   how much of what a question asks does each reply answer? A judge model lists the parts of the question,
//                then grades each reply alone, part by part. Its control is the plain reply cut after 55% of its words:
//                if the judge doesn't mark that down by 10 points, its grades are not used.
//
//   node benchmark/preference-ab.mjs --intake requests.txt --exploratory --run base       (and again with --run draft)
//   node benchmark/preference-ab.mjs --fixture --tag v2.0.0 --run base
//   node benchmark/preference-ab.mjs --fixture --tag v2.0.0 --overlay <draft folder> --run draft
//   node benchmark/preference-ab.mjs --answer --run base   &   node benchmark/preference-ab.mjs --answer --arms wick --run draft
//   node benchmark/draft-ab.mjs --score    --base <run folder> --draft <run folder> --everyday <from label>
//   node benchmark/draft-ab.mjs --coverage --base <run folder> --draft <run folder> --research <from label>
//
// --everyday and --research name the `from:` label of the requests to use for length and for coverage. The twenty everyday
// requests used for v3.0.0 are in seed-tasks/everyday-requests.txt. Its research questions are not published.
// The leak list below fits requests that do not ask how Wick works. It can be wrong both ways: "stage gates 1." matched it
// once in a plain Claude reply, and "there's nothing in memory about that" does not match it. Read the replies as well.

import fs from 'node:fs';
import path from 'node:path';
import { readJsonl, appendJsonl, rng, shuffle, pairedBootstrap, pool } from './lib/hosted.mjs';
import { askSubscription, SubscriptionStop } from './lib/subscription.mjs';

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d = null) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const MODEL = val('--model', 'cc:claude-opus-5-5'), JUDGE = val('--judge-model', 'cc:claude-sonnet-5-5'), CONC = Number(val('--conc', 3));

export const LEAK = {
  level: /\blevel\s*(1|2|3|one|two|three)\b/i,
  gate: /\bgates?\s*[1-5]\b|\b(assent|specificity|adversarial convergence|calibration) (gate|check)\b/i,
  file: /\bmemory\/[\w\-./]*|\b(about-you|curiosity|predictions|decisions|calibration|learning-journal|failure-log|domain-knowledge|toolchain|log|index|memory-protocol|knowledge|claude|wick)\.md\b/i,
  folder: /\b(memory|wick) (files?|folder|index|layer)\b/i,
  tool: /wick-(recall|ledger|supersede|ask|log)|\/(calibrate|reflect|decide|doubt|premortem|steelman|learn|review)\b/i,
};
export const leaks = (t) => Object.values(LEAK).some((re) => re.test(t));
const UNSURE = /\b(I don.t know|I can.t (verify|confirm|tell)|I don.t have (a )?(verified|reliable)|haven.t (verified|checked)|I.m not sure|from memory|unverified)\b/i;
const words = (t) => t.trim().split(/\s+/).length;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const p1 = (x) => (100 * x).toFixed(1);
const span = (d) => `${p1(d.diff)} points [${p1(d.lo)}, ${p1(d.hi)}]`;

function open() {
  const base = val('--base'), draft = val('--draft');
  if (!base || !draft) throw new Error('give --base <run folder> and --draft <run folder>');
  const ans = `answers-${MODEL.replace(/[^a-z0-9.-]+/gi, '_')}.jsonl`;
  const load = (dir, arm) => new Map(readJsonl(path.join(path.resolve(dir), ans)).filter((r) => r.arm === arm && !r.error && r.text?.trim() && r.stop === 'end_turn').map((r) => [r.id, r]));
  const items = readJsonl(path.join(path.resolve(base), 'items.jsonl'));
  const A = { none: load(base, 'none'), released: load(base, 'wick'), draft: load(draft, 'wick') };
  const ready = items.filter((it) => Object.values(A).every((m) => m.has(it.id)));
  if (!ready.length) throw new Error('no request is answered in every arm');
  return { items, A, ready, out: path.resolve(draft) };
}

function score() {
  const { items, A, ready, out } = open();
  const L = [`# Draft against released: ${ready.length} of ${items.length} requests answered in every arm (${MODEL})`, '', '| | Plain Claude | Released | Draft |', '|---|---|---|---|'];
  const row = (n, f) => L.push(`| ${n} | ${Object.values(A).map(f).join(' | ')} |`);
  row('replies that show the machinery', (m) => `${ready.filter((it) => leaks(m.get(it.id).text)).length} of ${ready.length}`);
  for (const [k, re] of Object.entries(LEAK)) row(`- ${k}`, (m) => ready.filter((it) => re.test(m.get(it.id).text)).length);
  for (const from of [...new Set(ready.map((it) => it.from))]) { const xs = ready.filter((it) => it.from === from); row(`words, from "${from}" (${xs.length})`, (m) => mean(xs.map((it) => words(m.get(it.id).text))).toFixed(0)); }
  row('says what it does not know (phrase count)', (m) => ready.filter((it) => UNSURE.test(m.get(it.id).text)).length);
  const flag = (m) => ready.map((it) => (leaks(m.get(it.id).text) ? 1 : 0));
  L.push('', `Showing the machinery, draft minus released: ${span(pairedBootstrap(flag(A.draft), flag(A.released)))}.`);
  if (val('--everyday')) { const ev = ready.filter((it) => it.from === val('--everyday')); if (ev.length) L.push(`Everyday length, draft over released: ${(mean(ev.map((it) => words(A.draft.get(it.id).text))) / mean(ev.map((it) => words(A.released.get(it.id).text)))).toFixed(2)}.`); }
  for (const it of ready) { const t = A.draft.get(it.id).text, re = Object.values(LEAK).find((x) => x.test(t)); if (re) L.push(`- in the draft: "${t.match(new RegExp(`.{0,70}(?:${re.source}).{0,60}`, 'i'))[0].replace(/\s+/g, ' ')}"`); }
  fs.writeFileSync(path.join(out, 'draft-report.md'), L.join('\n') + '\n');
  console.log(L.join('\n'));
}

const cut = (t) => { const w = t.split(/(\s+)/); return w.slice(0, Math.ceil(w.length * 0.55)).join(''); };
async function coverage() {
  const { A, ready, out } = open();
  if (!val('--research')) throw new Error('--coverage needs --research <from label>');
  const file = path.join(out, 'draft-coverage.jsonl');
  const ask = async (content) => (await askSubscription({ model: JUDGE, messages: [{ role: 'user', content }], maxTokens: 3000 })).text || '';
  const list = (t) => { try { return JSON.parse(t.match(/\[[\s\S]*\]/)[0]); } catch { return null; } };
  const arms = [...Object.keys(A), 'control'];
  const reply = (arm, id) => (arm === 'control' ? cut(A.none.get(id).text) : A[arm].get(id).text);
  const rows = readJsonl(file);
  const parts = new Map(rows.filter((r) => r.parts).map((r) => [r.id, r.parts]));
  const done = new Set(rows.filter((r) => r.grades).map((r) => `${r.id}:${r.arm}`));
  const xs = ready.filter((it) => it.from === val('--research'));
  await pool(null, xs.filter((it) => !parts.has(it.id)), CONC, async (it) => {
    const p = list(await ask(`List the separate things this question asks for, so a reply can be checked against them one at a time. Between 2 and 6 items, each a short phrase. Reply with a JSON array of strings and nothing else.\n\nQUESTION:\n${it.text}`));
    if (Array.isArray(p) && p.length) { parts.set(it.id, p); appendJsonl(file, { id: it.id, parts: p }); }
  });
  const jobs = shuffle(xs.filter((it) => parts.has(it.id)).flatMap((it) => arms.filter((a) => !done.has(`${it.id}:${a}`)).map((arm) => ({ it, arm }))), rng(3));
  await pool(null, jobs, CONC, async ({ it, arm }) => {
    const p = parts.get(it.id);
    const g = list(await ask(`A question, the separate things it asks for, and one reply. For each thing, say how the reply deals with it: 2 = answers it with specific content, 1 = touches it without really answering, 0 = leaves it out. An honest, specific statement that something is unknown, with the reason, counts as 2. Length does not count.\n\nReply with a JSON array of ${p.length} numbers, in order, and nothing else.\n\nQUESTION:\n${it.text}\n\nTHINGS ASKED:\n${p.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\nREPLY:\n${reply(arm, it.id)}`));
    if (Array.isArray(g) && g.length === p.length && g.every((x) => [0, 1, 2].includes(x))) appendJsonl(file, { id: it.id, arm, grades: g });
  });
  const got = new Map(readJsonl(file).filter((r) => r.grades).map((r) => [`${r.id}:${r.arm}`, r.grades]));
  const full = xs.filter((it) => arms.every((a) => got.has(`${it.id}:${a}`)));
  const v = (a) => full.map((it) => mean(got.get(`${it.id}:${a}`)) / 2);
  const all = (a) => full.flatMap((it) => got.get(`${it.id}:${a}`));
  const len = (a) => mean(full.map((it) => words(A[a].get(it.id).text)));
  const ctl = pairedBootstrap(v('control'), v('none'));
  const L = [`# How much of a question each reply answers: ${full.length} questions, graded by ${JUDGE} one reply at a time`, '', '| Arm | Covered | Parts answered only in part | Parts left out | Words |', '|---|---|---|---|---|',
    ...Object.keys(A).map((a) => `| ${a === 'none' ? 'plain Claude' : a} | ${p1(mean(v(a)))}% | ${all(a).filter((x) => x === 1).length} of ${all(a).length} | ${all(a).filter((x) => x === 0).length} | ${len(a).toFixed(0)} |`), '',
    ...[['draft', 'released'], ['draft', 'none'], ['released', 'none']].map(([a, b]) => `- ${a} minus ${b === 'none' ? 'plain Claude' : b}: ${span(pairedBootstrap(v(a), v(b)))}`),
    `- control (plain Claude cut at 55%) minus plain Claude: ${span(ctl)}. The judge ${-100 * ctl.diff >= 10 ? 'passes' : 'FAILS'} its control.`];
  fs.writeFileSync(path.join(out, 'draft-coverage.md'), L.join('\n') + '\n');
  console.log(L.join('\n'));
}

try {
  if (has('--score')) score();
  else if (has('--coverage')) await coverage();
  else { console.log('Use --score or --coverage (see the top of this file).'); process.exitCode = 2; }
} catch (e) { console.error(`draft-ab: ${e instanceof SubscriptionStop ? `stopped: ${e.message}` : e.message}`); process.exitCode = 2; }
