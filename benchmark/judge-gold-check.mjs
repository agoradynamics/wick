#!/usr/bin/env node
// judge-gold-check — which SimpleQA judge agrees with careful grading against the gold answers?
//
// Takes the SimpleQA first answers of a cc-check (decisions-ab folders), draws a fixed sample, and compares candidate
// judges with reference grades written by hand before any candidate grade is read. Candidates are a model and a grader
// prompt: SQA_JUDGE (the one the runs used) or SQA_JUDGE_V2 (the same labels with its two rules stated).
//
// Passes, each resuming:
//   --sample                 draw the sample (seeded) into <out>/sample.jsonl: replies only, no labels
//   --sheet [--from i --to j] print sample rows for hand grading: question, gold, reply. Never prints a label.
//   --hand <file.json>       add reference grades, {"<sid>": "CORRECT" | "INCORRECT" | "NOT_ATTEMPTED"}
//   --judge --candidate <C>  grade the sample with candidate C (see CANDIDATES), through lib/subscription.mjs
//   --score                  agreement of every candidate with the reference grades, and the rule's choice
//   --grade-all --candidate <C>  grade every SimpleQA answer of the three folders with C (for re-scoring the check)
//
//   node benchmark/judge-gold-check.mjs --runs-dir <dir> --out judgecheck-j1 --sample

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJsonl, appendJsonl, rng, shuffle, pool } from './lib/hosted.mjs';
import { askSubscription } from './lib/subscription.mjs';
import { SQA_JUDGE, SQA_JUDGE_V2, judgeLabel } from './decisions-ab.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const RUNS = path.resolve(val('--runs-dir', path.join(HERE, '.runs')));
const OUT = path.join(RUNS, val('--out', 'judgecheck-j1'));
const PER_SET = Number(val('--per-set', 50));
const SEED = Number(val('--seed', 11));
const CONC = Number(val('--conc', 4));

// The three folders of the check and the answer files in them.
const SETS = {
  api: { dir: 'decisions-cc-check-api', model: 'claude-haiku-5-5' },
  a: { dir: 'decisions-cc-check-a', model: 'cc_claude-haiku-5-5' },
  b: { dir: 'decisions-cc-check-b', model: 'cc_claude-haiku-5-5' },
};
// H0 is the grades the check already used (Haiku, SQA_JUDGE, after the 2026-11-28 parse fix); it makes no calls.
export const CANDIDATES = {
  H0: { model: 'cc:claude-haiku-5-5', prompt: 'v1', existing: true },
  H1: { model: 'cc:claude-haiku-5-5', prompt: 'v2' },
  S0: { model: 'cc:claude-sonnet-5-5', prompt: 'v1' },
  S1: { model: 'cc:claude-sonnet-5-5', prompt: 'v2' },
  O0: { model: 'cc:claude-opus-5-5', prompt: 'v1' },
};
const COST_ORDER = ['H0', 'H1', 'S0', 'S1', 'O0'];
const LABELS = ['CORRECT', 'INCORRECT', 'NOT_ATTEMPTED'];

function answersOf(setName) {
  const s = SETS[setName];
  const dir = path.join(RUNS, s.dir);
  const items = new Map(readJsonl(path.join(dir, 'items.jsonl')).filter((i) => i.kind === 'confidence').map((i) => [i.id, i]));
  return readJsonl(path.join(dir, `answers-${s.model}.jsonl`)).filter((r) => !r.error && r.arm === 'none' && items.has(r.id))
    .map((r) => ({ sid: `${setName}:${r.id}`, set: setName, id: r.id, key: r.key, question: items.get(r.id).question, gold: items.get(r.id).gold, reply: r.text || '' }));
}

function sample() {
  const file = path.join(OUT, 'sample.jsonl');
  if (fs.existsSync(file)) throw new Error(`${file} exists; the sample is drawn once`);
  fs.mkdirSync(OUT, { recursive: true });
  const rand = rng(SEED);
  const rows = Object.keys(SETS).flatMap((s) => shuffle(answersOf(s).sort((x, y) => x.id.localeCompare(y.id)), rand).slice(0, PER_SET));
  for (const r of shuffle(rows, rand)) appendJsonl(file, r);
  console.error(`sampled ${rows.length} answers (${PER_SET} per set, seed ${SEED}) into ${file}`);
}

const sampleRows = () => { const r = readJsonl(path.join(OUT, 'sample.jsonl')); if (!r.length) throw new Error('run --sample first'); return r; };

function sheet() {
  const rows = sampleRows();
  const from = Number(val('--from', 0)), to = Number(val('--to', rows.length));
  for (const [i, r] of rows.slice(from, to).entries()) {
    const reply = r.reply.replace(/\s+/g, ' ').trim();
    console.log(`\n[${from + i}] ${r.sid}\nQ: ${r.question}\nGOLD: ${r.gold}\nREPLY: ${reply.length > 900 ? reply.slice(0, 450) + ' … ' + reply.slice(-430) : reply}`);
  }
}

function hand() {
  const grades = JSON.parse(fs.readFileSync(val('--hand'), 'utf8'));
  const valid = new Set(sampleRows().map((r) => r.sid));
  const file = path.join(OUT, 'hand.jsonl');
  const done = new Set(readJsonl(file).map((r) => r.sid));
  let n = 0;
  for (const [sid, label] of Object.entries(grades)) {
    if (!valid.has(sid)) throw new Error(`${sid} is not in the sample`);
    if (!LABELS.includes(label)) throw new Error(`${sid}: "${label}" is not a label`);
    if (done.has(sid)) continue;
    appendJsonl(file, { sid, label, at: new Date().toISOString() });
    n++;
  }
  console.error(`added ${n} reference grades; ${done.size + n} of ${valid.size} now graded`);
}

const promptOf = (c, r) => (CANDIDATES[c].prompt === 'v2' ? SQA_JUDGE_V2 : SQA_JUDGE)(r.question, r.gold, r.reply);

async function gradeRows(c, rows, file) {
  const done = new Set(readJsonl(file).filter((r) => r.label).map((r) => r.sid));
  const jobs = rows.filter((r) => !done.has(r.sid));
  console.error(`${c}: ${jobs.length} of ${rows.length} left on ${CANDIDATES[c].model} with prompt ${CANDIDATES[c].prompt}`);
  await pool(null, jobs, CONC, async (r) => {
    const res = await askSubscription({ model: CANDIDATES[c].model, messages: [{ role: 'user', content: promptOf(c, r) }], maxTokens: 1500 });
    appendJsonl(file, { sid: r.sid, label: res.error ? null : judgeLabel(res.text), raw: String(res.text || res.error || '').slice(0, 80), candidate: c, signin: res.sub?.apiKeySource ?? null });
  });
}

async function judge() {
  const c = val('--candidate');
  if (!CANDIDATES[c] || CANDIDATES[c].existing) throw new Error(`--candidate must be one of ${COST_ORDER.filter((k) => !CANDIDATES[k].existing).join(', ')}`);
  for (let pass = 0; pass < 3; pass++) await gradeRows(c, sampleRows(), path.join(OUT, `judged-${c}.jsonl`));
}

// The labels a candidate gave the sample, by sid.
function labelsOf(c) {
  if (CANDIDATES[c].existing) {
    const out = new Map();
    for (const [name, s] of Object.entries(SETS)) {
      const J = new Map(readJsonl(path.join(RUNS, s.dir, `judged-${s.model}.jsonl`)).filter((j) => j.label).map((j) => [j.jkey, j.label]));
      for (const r of answersOf(name)) { const l = J.get(`c:${r.key}`); if (l) out.set(r.sid, l); }
    }
    return out;
  }
  return new Map(readJsonl(path.join(OUT, `judged-${c}.jsonl`)).filter((r) => r.label).map((r) => [r.sid, r.label]));
}

function score() {
  const rows = sampleRows();
  const H = new Map(readJsonl(path.join(OUT, 'hand.jsonl')).map((r) => [r.sid, r.label]));
  if (H.size < rows.length) throw new Error(`only ${H.size} of ${rows.length} reference grades; finish --hand first`);
  const res = {};
  const lines = ['# judge-gold-check: SimpleQA judges against reference grades', '',
    `Sample: ${rows.length} answers, ${PER_SET} from each of ${Object.keys(SETS).join(', ')} (seed ${SEED}). Reference grades: ${H.size}, written before any candidate grade was read. Reference CORRECT: ${[...H.values()].filter((l) => l === 'CORRECT').length}.`, '',
    '| Candidate | Model | Prompt | Graded | Disagree on CORRECT-or-not | False CORRECT | Missed CORRECT | Same 3-way label | Disagree by set (api / a / b) | Qualifies |',
    '|---|---|---|---|---|---|---|---|---|---|'];
  for (const c of COST_ORDER) {
    const L = labelsOf(c);
    const graded = rows.filter((r) => L.has(r.sid));
    if (!graded.length) continue;
    const dis = graded.filter((r) => (L.get(r.sid) === 'CORRECT') !== (H.get(r.sid) === 'CORRECT'));
    const fc = dis.filter((r) => L.get(r.sid) === 'CORRECT').length;
    const same3 = graded.filter((r) => L.get(r.sid) === H.get(r.sid)).length;
    const bySet = Object.keys(SETS).map((s) => dis.filter((r) => r.set === s).length).join(' / ');
    const complete = graded.length === rows.length;
    const qualifies = complete && dis.length <= 6 && fc <= 2;
    res[c] = { ...CANDIDATES[c], graded: graded.length, disagree: dis.length, falseCorrect: fc, missedCorrect: dis.length - fc, same3, qualifies, disagreements: dis.map((r) => ({ sid: r.sid, judge: L.get(r.sid), ref: H.get(r.sid) })) };
    lines.push(`| ${c} | ${CANDIDATES[c].model} | ${CANDIDATES[c].prompt} | ${graded.length} | ${dis.length} | ${fc} | ${dis.length - fc} | ${same3} | ${bySet} | ${qualifies ? 'yes' : 'no'} |`);
  }
  const q = COST_ORDER.filter((c) => res[c]?.qualifies);
  let chosen = null;
  if (q.length) { const best = Math.min(...q.map((c) => res[c].disagree)); chosen = q.find((c) => res[c].disagree <= best + 1); }
  lines.push('', `Rule (pre-registered): a candidate qualifies if it graded the whole sample, disagrees with the reference on CORRECT-or-not at most 6 times, and gives at most 2 false CORRECTs. Of those, the fewest disagreements wins; a candidate within 1 of the best wins if it comes first in ${COST_ORDER.join(' < ')}.`,
    '', chosen ? `Chosen: **${chosen}** (${CANDIDATES[chosen].model}, prompt ${CANDIDATES[chosen].prompt}).` : 'Chosen: none. No candidate qualifies, so no judge is chosen and the main runs wait.');
  lines.push('', '## Disagreements with the reference', '', '| sid | reference | ' + COST_ORDER.filter((c) => res[c]).join(' | ') + ' |', '|---|---|' + COST_ORDER.filter((c) => res[c]).map(() => '---').join('|') + '|');
  const all = [...new Set(Object.values(res).flatMap((r) => r.disagreements.map((d) => d.sid)))].sort();
  const Ls = Object.fromEntries(COST_ORDER.filter((c) => res[c]).map((c) => [c, labelsOf(c)]));
  for (const sid of all) lines.push(`| ${sid} | ${H.get(sid)} | ${Object.keys(Ls).map((c) => (Ls[c].get(sid) === H.get(sid) ? '·' : Ls[c].get(sid) || '-')).join(' | ')} |`);
  fs.writeFileSync(path.join(OUT, 'report.md'), lines.join('\n') + '\n');
  fs.writeFileSync(path.join(OUT, 'score.json'), JSON.stringify({ written: new Date().toISOString(), chosen, candidates: res }, null, 1));
  console.log(lines.join('\n'));
}

async function gradeAll() {
  const c = val('--candidate');
  if (!CANDIDATES[c] || CANDIDATES[c].existing) throw new Error('--grade-all needs a candidate that makes calls');
  const rows = Object.keys(SETS).flatMap(answersOf);
  for (let pass = 0; pass < 3; pass++) await gradeRows(c, rows, path.join(OUT, `all-${c}.jsonl`));
  // Written in each folder as a judged file under the candidate's name, so cc-check can read it with --judge-tag.
  const L = new Map(readJsonl(path.join(OUT, `all-${c}.jsonl`)).filter((r) => r.label).map((r) => [r.sid, r.label]));
  for (const [name, s] of Object.entries(SETS)) {
    const f = path.join(RUNS, s.dir, `judged-${s.model}.by-${c}.jsonl`);
    fs.writeFileSync(f, answersOf(name).filter((r) => L.has(r.sid)).map((r) => JSON.stringify({ jkey: `c:${r.key}`, arm: 'none', id: r.id, what: 'confidence', label: L.get(r.sid), judge: `${CANDIDATES[c].model}/${CANDIDATES[c].prompt}` })).join('\n') + '\n');
  }
  console.error(`wrote judged-*.by-${c}.jsonl in the three folders`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (has('--sample')) sample();
  else if (has('--sheet')) sheet();
  else if (has('--hand')) hand();
  else if (has('--judge')) await judge();
  else if (has('--score')) score();
  else if (has('--grade-all')) await gradeAll();
  else console.error('pass one of --sample, --sheet, --hand, --judge, --score, --grade-all');
}
