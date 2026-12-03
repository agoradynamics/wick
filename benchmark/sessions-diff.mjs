#!/usr/bin/env node
// Is one memory design better than another? (Test 3, between two runs)
//
// sessions-ab.mjs compares a memory design with plain notes on one set of histories. This compares two designs that were
// run on different histories: (new design minus plain notes) minus (old design minus plain notes). Each design is measured
// against plain notes on its own set, so a set that happens to be easier does not decide it.
//
//   node benchmark/sessions-diff.mjs --new <run folder> --old <run folder> --model cc:claude-haiku-5-5
//   node benchmark/sessions-diff.mjs --selftest        made-up data with known answers
//
// Both folders come from sessions-ab.mjs, with the arms notes and wick read and judged. Read both runs in the same hours:
// Claude's behaviour drifts. Independent bootstraps of the two paired differences, 2,000 resamples, seed 7.

import fs from 'node:fs';
import path from 'node:path';
import { rng, readJsonl, pairedBootstrap } from './lib/hosted.mjs';

const argv = process.argv.slice(2);
const val = (f, d = null) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const p1 = (x) => (100 * x).toFixed(1);

// One random stream feeds both bootstraps, so they stay independent of each other.
export function diffOfDiffs(dNew, dOld, { iters = 2000, seed = 7 } = {}) {
  const rand = rng(seed);
  const boot = (d) => Array.from({ length: iters }, () => { let s = 0; for (let i = 0; i < d.length; i++) s += d[Math.floor(rand() * d.length)]; return s / d.length; });
  const a = boot(dNew), b = boot(dOld);
  const out = a.map((x, i) => x - b[i]).sort((x, y) => x - y);
  return { diff: mean(dNew) - mean(dOld), lo: out[Math.floor(iters * 0.025)], hi: out[Math.floor(iters * 0.975)] };
}

function load(dir, model) {
  const slug = model.replace(/[^a-z0-9.-]+/gi, '_');
  const judged = path.join(dir, `judged-${slug}.jsonl`);
  if (!fs.existsSync(judged)) throw new Error(`no ${path.basename(judged)} in ${dir}: run sessions-ab.mjs --read and --judge first`);
  const ids = readJsonl(path.join(dir, 'items.jsonl')).map((x) => x.qid);
  const V = new Map(readJsonl(judged).map((r) => [`${r.arm}__${r.qid}`, r.verdict]));
  const both = ids.filter((id) => V.has(`wick__${id}`) && V.has(`notes__${id}`));
  return { n: ids.length, wick: both.map((id) => V.get(`wick__${id}`)), notes: both.map((id) => V.get(`notes__${id}`)) };
}

if (argv.includes('--selftest')) {
  const r = rng(11);
  const mk = (n, p) => Array.from({ length: n }, () => (r() < p ? 1 : r() < 0.3 ? -1 : 0));
  const far = diffOfDiffs(Array(48).fill(0), Array.from({ length: 72 }, (_, i) => (i % 3 === 0 ? -1 : 0)));
  let hits = 0;
  for (let t = 0; t < 300; t++) { const x = diffOfDiffs(mk(48, 0.2), mk(72, 0.2), { iters: 400, seed: 100 + t }); if (x.lo > 0 || x.hi < 0) hits++; }
  const ok = Math.abs(far.diff - 1 / 3) < 1e-9 && far.lo > 0 && hits < 33;
  console.log(`a true gap of 33.3 points: ${p1(far.diff)} [${p1(far.lo)}, ${p1(far.hi)}]; false alarms with no gap: ${hits} of 300 (about 15 expected). ${ok ? 'ok' : 'FAILED'}`);
  process.exitCode = ok ? 0 : 1;
} else if (!val('--new') || !val('--old') || !val('--model')) {
  console.error('usage: node benchmark/sessions-diff.mjs --new <run folder> --old <run folder> --model <writer and reader model>');
  process.exitCode = 2;
} else {
  try {
    const a = load(path.resolve(val('--new')), val('--model')), b = load(path.resolve(val('--old')), val('--model'));
    const pa = pairedBootstrap(a.wick, a.notes), pb = pairedBootstrap(b.wick, b.notes);
    const d = diffOfDiffs(a.wick.map((x, i) => x - a.notes[i]), b.wick.map((x, i) => x - b.notes[i]));
    const row = (n, x) => `| ${n} | ${p1(x.diff)} [${p1(x.lo)}, ${p1(x.hi)}] |`;
    if (a.wick.length < a.n || b.wick.length < b.n) console.log(`INCOMPLETE: ${a.wick.length} of ${a.n} and ${b.wick.length} of ${b.n} questions are graded in both arms. Not a result.\n`);
    console.log(['| Set | Plain notes | Memory |', '|---|---|---|', `| new design, ${a.wick.length} histories | ${p1(mean(a.notes))}% | ${p1(mean(a.wick))}% |`,
      `| old design, ${b.wick.length} histories | ${p1(mean(b.notes))}% | ${p1(mean(b.wick))}% |`, '', '| Difference | Points [95% interval] |', '|---|---|',
      row('new design minus notes', pa), row('old design minus notes', pb), row('**the first minus the second**', d)].join('\n'));
  } catch (e) { console.error(`sessions-diff: ${e.message}`); process.exitCode = 2; }
}
