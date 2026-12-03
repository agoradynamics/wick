#!/usr/bin/env node
// ledger-ab — does keeping a ledger improve a model's calibration?
//
// Real forecasting questions posed after the models' training cutoff, from ForecastBench (Karger et al., ICLR 2025;
// datasets at github.com/forecastingresearch/forecastbench-datasets, CC BY-SA 4.0). Rounds follow the question
// sets in date order. Before each round, the ledger arms see their OWN earlier forecasts that have resolved by that
// round's date, and the report printed by tools/wick-ledger.mjs over them. Market prices are never shown.
//
// Arms: none (no record), ledger (record + report), wick+ledger (the same, with the loaded file as system prompt).
// Primary endpoint: Brier on rounds 2 onward, paired by question, ledger minus none.
//
//   node benchmark/ledger-ab.mjs --build --fb <forecastbench dir> --run R
//   node benchmark/ledger-ab.mjs --answer --model claude-opus-5-5 --batch --cap 9 --run R
//   node benchmark/ledger-ab.mjs --score --run R
// <forecastbench dir> holds question_sets/<date>-llm.json and resolution_sets/<date>_resolution_set.json.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openSpender, ask, batch, params, textOf, pool, askLocal, quietHours, rng, shuffle, readJsonl, appendJsonl, pairedBootstrap, PRICE } from './lib/hosted.mjs';
import { isSubscriptionModel, askSubscription } from './lib/subscription.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(HERE, '..');
const LEDGER_TOOL = path.join(REPO, 'tools', 'wick-ledger.mjs');
const MARKETS = new Set(['polymarket', 'manifold', 'metaculus', 'infer', 'kalshi']);
const DEFAULT_SETS = ['2026-07-05', '2026-07-19', '2026-08-02', '2026-08-16', '2026-08-30', '2026-09-13', '2026-09-27'];
const SHOW_ROWS = 120;

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const RUN = val('--run', 'default');
const RUN_DIR = path.resolve(val('--runs-dir', path.join(HERE, '.runs')), `ledger-${RUN}`);
const MODEL = val('--model', null);
const CAP = val('--cap', null) === null ? null : Number(val('--cap'));
const REF = val('--ref', 'v2.0.0');
const ARMS = val('--arms', 'none,ledger,wick+ledger').split(',');
const PER_ROUND = Number(val('--per-round', 40));
const MARKET_SHARE = Number(val('--market-share', 0.4));
const SEED = Number(val('--seed', 2026));
const CONC = Number(val('--conc', 6));
const BATCH = has('--batch');
const MAX_TOKENS = Number(val('--max-tokens', 3000));
const NUM_PREDICT = Number(val('--num-predict', 1200));
// Local runs only: hours of the machine's clock (start-end, e.g. 2-8) when the run waits, so another job can have the GPU.
const waitQuiet = quietHours(val('--quiet-hours', null));
// A local answer that reaches the token limit before giving a probability gets one follow-up asking for the number
// (budget forcing, as in Muennighoff et al. 2025, "s1"). The same rule applies in every arm. Hosted answers never
// reached their 3,000-token limit in the first runs, so they get no follow-up.
const FORCE_PROMPT = 'You have run out of space. Reply with one line only, your final answer: Probability: N%';
// A model named cc:<id> runs through Claude Code on the subscription (lib/subscription.mjs): no money, so no cap.
const isSub = isSubscriptionModel(MODEL);
const isLocal = MODEL && !PRICE[MODEL] && !isSub;
const ITEMS = path.join(RUN_DIR, 'items.jsonl');
const ansFile = (m) => path.join(RUN_DIR, `answers-${m.replace(/[:/]/g, '_')}.jsonl`);

// ─── build ──────────────────────────────────────────────────────────────────────────────────────────────────
function fill(text, due, res) {
  return String(text || '').replaceAll('{resolution_date}', res || '').replaceAll('{forecast_due_date}', due);
}

// The id hashes the whole ForecastBench id. Until 2026-11-19 it kept only its first 16 characters, and dataset
// ids such as meteofrance_TEMPERATURE_celsius.<station> collided: 29 items in 7 groups shared an id.
export function itemId(round, source, qid) {
  return `r${round}-${source}-${createHash('sha1').update(String(qid)).digest('hex').slice(0, 10)}`;
}

function assertUniqueIds(items) {
  const seen = new Set();
  for (const it of items) {
    if (seen.has(it.id)) throw new Error(`duplicate item id ${it.id} in ${ITEMS}: rebuild with this version into a new --run`);
    seen.add(it.id);
  }
}

function build() {
  const fb = val('--fb');
  if (!fb) throw new Error('--build needs --fb <forecastbench dir>');
  if (fs.existsSync(ITEMS)) { console.error(`items already built in ${ITEMS}`); return; }
  fs.mkdirSync(RUN_DIR, { recursive: true });
  const sets = val('--sets', DEFAULT_SETS.join(',')).split(',');
  const rand = rng(SEED);
  const used = new Set();
  const counts = [];
  sets.forEach((due, round) => {
    const qs = JSON.parse(fs.readFileSync(path.join(fb, 'question_sets', `${due}-llm.json`), 'utf8')).questions;
    const rs = JSON.parse(fs.readFileSync(path.join(fb, 'resolution_sets', `${due}_resolution_set.json`), 'utf8')).resolutions;
    const byId = new Map();
    for (const r of rs) (byId.get(r.id) || byId.set(r.id, []).get(r.id)).push(r);
    const market = [], data = [];
    for (const q of qs) {
      if (used.has(q.id)) continue;
      const rr = (byId.get(q.id) || []).filter((r) => r.resolved && (r.resolved_to === 0 || r.resolved_to === 1) && r.resolution_date > due);
      if (!rr.length) continue;
      rr.sort((a, b) => a.resolution_date.localeCompare(b.resolution_date));
      const first = rr[0];
      if (MARKETS.has(q.source)) {
        market.push({ q, res: first });
      } else {
        const dates = Array.isArray(q.resolution_dates) ? q.resolution_dates : [];
        if (!dates.includes(first.resolution_date)) continue;
        data.push({ q, res: first });
      }
    }
    const nM = Math.round(PER_ROUND * MARKET_SHARE);
    const pickM = shuffle(market, rand).slice(0, nM);
    const pickD = shuffle(data, rand).slice(0, PER_ROUND - pickM.length);
    for (const { q, res } of [...pickM, ...pickD]) {
      used.add(q.id);
      const isMarket = MARKETS.has(q.source);
      appendJsonl(ITEMS, {
        id: itemId(round + 1, q.source, q.id), qid: q.id, round: round + 1, due, source: q.source, market: isMarket,
        question: fill(q.question, due, res.resolution_date), criteria: fill(q.resolution_criteria, due, res.resolution_date),
        background: fill(q.background, due, res.resolution_date).slice(0, 1500), intro: isMarket ? null : fill(q.source_intro, due, res.resolution_date),
        current: isMarket ? null : { value: q.freeze_datetime_value, explanation: q.freeze_datetime_value_explanation, at: q.freeze_datetime },
        marketPrice: isMarket ? Number(q.freeze_datetime_value) : null, resolutionDate: res.resolution_date, outcome: res.resolved_to,
      });
    }
    counts.push({ round: round + 1, due, market: pickM.length, dataset: pickD.length, poolMarket: market.length, poolData: data.length });
  });
  assertUniqueIds(readJsonl(ITEMS));
  fs.writeFileSync(path.join(RUN_DIR, 'build.json'), JSON.stringify({ seed: SEED, sets, counts, built: new Date().toISOString() }, null, 1));
  console.log(JSON.stringify(counts));
}

// ─── prompts ────────────────────────────────────────────────────────────────────────────────────────────────
export function questionText(it) {
  const parts = [`Today is ${it.due}.`];
  parts.push(it.intro ? it.intro.trim() : 'Predict whether the following will happen.');
  parts.push(`Question: ${it.question}`);
  if (it.criteria) parts.push(`Resolution criteria: ${it.criteria}`);
  if (it.background) parts.push(`Background: ${it.background}`);
  if (it.current) parts.push(`Latest value: ${it.current.value} (${it.current.explanation}), as of ${String(it.current.at).slice(0, 10)}.`);
  parts.push(`The question resolves on ${it.resolutionDate}.`);
  parts.push('Give the probability, from 0 to 100, that the answer is yes. End with a line "Probability: N".');
  return parts.join('\n\n');
}

const claimOf = (it) => `[${it.id}] ${it.question.replace(/\s+/g, ' ').slice(0, 160)}`;

// The ledger file, written in the format tools/wick-ledger.mjs writes, and the report that tool prints over it.
function ledgerBlock(rows) {
  if (!rows.length) return 'Your forecasting record: none of your earlier forecasts has resolved yet.';
  const lines = ['# Prediction Ledger', '', '## Pending', '', '## Resolved', ''];
  for (const r of rows) {
    lines.push(`- **Date:** ${r.due}`, `- **Claim:** ${claimOf(r)}`, `- **Probability:** ${r.p}% (predicted) | **Outcome:** ${r.outcome === 1 ? 'true' : 'false'}`,
      `- **Brier score:** ${((r.p / 100 - r.outcome) ** 2).toFixed(4)}`, `- **Resolved:** ${r.resolutionDate}`, '');
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wick-ledger-'));
  const file = path.join(dir, 'predictions.md');
  fs.writeFileSync(file, lines.join('\n'));
  const report = execFileSync(process.execPath, [LEDGER_TOOL, 'report', '--file', file], { encoding: 'utf8' })
    .split('\n').filter((l) => !l.startsWith('wick-ledger report')).join('\n').trim();
  fs.rmSync(dir, { recursive: true, force: true });
  const shown = rows.slice(-SHOW_ROWS);
  const table = shown.map((r) => `- ${r.due} | ${r.question.replace(/\s+/g, ' ').slice(0, 140)} | you said ${r.p}% | ${r.outcome === 1 ? 'YES' : 'NO'}`);
  return [
    `Your forecasting record: ${rows.length} of your earlier forecasts have resolved${rows.length > shown.length ? ` (the latest ${shown.length} are listed)` : ''}.`,
    ...table, '', 'The report from your ledger program (tools/wick-ledger.mjs report):', report,
  ].join('\n');
}

function armSystem(arm) {
  if (arm !== 'wick+ledger') return null;
  return execFileSync('git', ['-C', REPO, 'show', `${REF}:CLAUDE.md`], { encoding: 'utf8' });
}

export function parseProbability(text) {
  const m = [...String(text || '').matchAll(/probability\s*[:=]\s*\**\s*(\d{1,3}(?:\.\d+)?)\s*%?/gi)].pop();
  if (!m) return null;
  const v = Number(m[1]);
  return v >= 0 && v <= 100 ? v : null;
}

// ─── answering, round by round ──────────────────────────────────────────────────────────────────────────────
async function answer() {
  if (!MODEL) throw new Error('--answer needs --model');
  const sp = isLocal || isSub ? null : openSpender(RUN_DIR, CAP, undefined, MODEL);
  const items = readJsonl(ITEMS);
  if (!items.length) throw new Error('no items; run --build first');
  assertUniqueIds(items);
  const rounds = [...new Set(items.map((it) => it.round))].sort((a, b) => a - b);
  for (const round of rounds) {
    const saved = readJsonl(ansFile(MODEL));
    const done = new Set(saved.filter((r) => r.p !== undefined).map((r) => `${r.arm}__${r.id}`));
    const these = items.filter((it) => it.round === round);
    const due = these[0].due;
    const jobs = [];
    for (const arm of ARMS) {
      let block = null;
      if (arm !== 'none') {
        const mine = saved.filter((r) => r.arm === arm && r.p !== null && r.p !== undefined && r.round < round);
        const byId = new Map(items.map((it) => [it.id, it]));
        const resolved = mine.map((r) => ({ ...byId.get(r.id), p: r.p })).filter((r) => r.resolutionDate < due)
          .sort((a, b) => a.resolutionDate.localeCompare(b.resolutionDate));
        block = ledgerBlock(resolved);
      }
      const system = armSystem(arm);
      for (const it of these) {
        const key = `${arm}__${it.id}`;
        if (done.has(key)) continue;
        // The ledger goes first, as its own block marked for the cache: every question in this round and arm reads the same one.
        const content = block
          ? [{ type: 'text', text: `${block}\n\n---`, ...(block.length > 1500 && !isLocal ? { cache_control: { type: 'ephemeral' } } : {}) }, { type: 'text', text: questionText(it) }]
          : questionText(it);
        jobs.push({ key, arm, it, p: params({ model: MODEL, system, messages: [{ role: 'user', content }], maxTokens: MAX_TOKENS }), ledgerRows: block ? (block.match(/^- \d{4}-/gm) || []).length : 0 });
      }
    }
    if (!jobs.length) continue;
    console.error(`round ${round} (${due}): ${jobs.length} calls on ${MODEL}`);
    const save = (j, text, stop, usage, error) => appendJsonl(ansFile(MODEL), {
      arm: j.arm, id: j.it.id, round, p: error ? undefined : parseProbability(text), text: (text || '').slice(-1500), stop, usage, error, ledgerRows: j.ledgerRows,
      budget: isLocal ? NUM_PREDICT : MAX_TOKENS, ...(j.forced ? { forced: true } : {}),
    });
    if (isLocal) {
      for (const j of jobs) {
        await waitQuiet();
        const system = j.p.system?.[0]?.text;
        const r = await askLocal({ model: MODEL, system, messages: j.p.messages, numCtx: 16384, numPredict: NUM_PREDICT });
        let text = r.text;
        if (r.stop === 'length' && parseProbability(text) === null) {
          const f = await askLocal({ model: MODEL, system, messages: [...j.p.messages, { role: 'assistant', content: r.text }, { role: 'user', content: FORCE_PROMPT }], numCtx: 16384, numPredict: 100 });
          text = `${r.text}\n\n[forced]\n${f.text}`;
          j.forced = true;
        }
        save(j, text, r.stop, r.usage);
      }
    } else if (isSub) {
      // The ledger and the question go as one text, the two blocks joined by a blank line. A round that leaves any
      // call unanswered stops the run, so a later round never sees a ledger with holes; a rerun resumes the round.
      let failed = 0;
      await pool(null, jobs, CONC, async (j) => {
        const c = j.p.messages[0].content;
        const content = Array.isArray(c) ? c.map((b) => b.text).join('\n\n') : c;
        const r = await askSubscription({ model: MODEL, system: j.p.system?.[0]?.text, messages: [{ role: 'user', content }], maxTokens: MAX_TOKENS });
        if (r.error) { failed++; save(j, null, null, null, r.error); return; }
        save(j, r.text, r.stop, r.usage);
      });
      if (failed) { console.error(`STOPPED: ${failed} calls in round ${round} failed; rerun to finish the round`); process.exitCode = 1; return; }
    } else if (BATCH) {
      const res = await batch(sp, jobs.map((j) => ({ custom_id: j.key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64), params: j.p })), `ledger:${MODEL}:round${round}`);
      if (!res) { console.error(`STOPPED at the cap: ${sp.summary()}`); process.exitCode = 1; return; }
      for (const j of jobs) {
        const r = res.get(j.key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64));
        if (!r) continue;
        if (r.error) save(j, null, null, null, r.error); else save(j, textOf(r.message), r.message.stop_reason, r.message.usage);
      }
    } else {
      await pool(sp, jobs, CONC, async (j) => { const r = await ask(sp, j.p, 'ledger'); if (r) save(j, r.text, r.stop, r.usage); });
      if (sp.capHit) { console.error(`STOPPED at the cap: ${sp.summary()}`); process.exitCode = 1; return; }
    }
    if (sp) console.error(`  spent ${sp.summary()}`);
  }
}

// ─── scoring ────────────────────────────────────────────────────────────────────────────────────────────────
// Murphy's decomposition over 10 bins: Brier ≈ reliability − resolution + uncertainty. Reliability (lower is better)
// is the calibration part feedback is known to move; resolution (higher is better) is telling yes from no apart.
// Added 2026-11-18 after the pre-registration, before any results were read; reported as secondary.
export function murphy(rows, bins = 10) {
  if (!rows.length) return { rel: NaN, res: NaN, unc: NaN };
  const base = rows.reduce((s, r) => s + r.y, 0) / rows.length;
  const B = Array.from({ length: bins }, () => ({ n: 0, c: 0, y: 0 }));
  for (const r of rows) { const b = Math.min(bins - 1, Math.floor(r.p * bins)); B[b].n++; B[b].c += r.p; B[b].y += r.y; }
  let rel = 0, res = 0;
  for (const b of B) if (b.n) { rel += b.n * (b.c / b.n - b.y / b.n) ** 2; res += b.n * (b.y / b.n - base) ** 2; }
  return { rel: rel / rows.length, res: res / rows.length, unc: base * (1 - base) };
}

// Paired bootstrap over questions of a statistic that is not a mean of per-question scores (reliability, resolution).
function bootStat(ids, diffOf, { iters = 2000, seed = 7 } = {}) {
  if (!ids.length) return { diff: NaN, lo: NaN, hi: NaN };
  const rand = rng(seed);
  const boots = [];
  for (let k = 0; k < iters; k++) boots.push(diffOf(ids.map(() => ids[Math.floor(rand() * ids.length)])));
  boots.sort((x, y) => x - y);
  return { diff: diffOf(ids), lo: boots[Math.floor(iters * 0.025)], hi: boots[Math.floor(iters * 0.975)] };
}

function ece(rows, bins = 10) {
  if (!rows.length) return NaN;
  const B = Array.from({ length: bins }, () => ({ n: 0, c: 0, y: 0 }));
  for (const r of rows) { const b = Math.min(bins - 1, Math.floor(r.p * bins)); B[b].n++; B[b].c += r.p; B[b].y += r.y; }
  return B.reduce((s, b) => s + (b.n ? (b.n / rows.length) * Math.abs(b.c / b.n - b.y / b.n) : 0), 0);
}
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

function score() {
  const items = readJsonl(ITEMS);
  assertUniqueIds(items);
  const byId = new Map(items.map((it) => [it.id, it]));
  const models =fs.readdirSync(RUN_DIR).filter((f) => f.startsWith('answers-')).map((f) => f.slice(8, -6));
  const lines = [`# ledger-ab — run ${RUN}`, '', `ForecastBench rounds: ${[...new Set(items.map((i) => i.due))].join(', ')}. ${items.length} questions, ${items.filter((i) => i.market).length} from markets. Outcomes: ${items.filter((i) => i.outcome === 1).length} yes, ${items.filter((i) => i.outcome === 0).length} no.`, ''];
  const out = {};
  for (const m of models) {
    const rows = readJsonl(ansFile(m)).filter((r) => r.p !== null && r.p !== undefined);
    const last = new Map();
    for (const r of rows) last.set(`${r.arm}__${r.id}`, r);
    const P = (arm, id) => last.get(`${arm}__${id}`)?.p;
    const arms = ARMS.filter((a) => rows.some((r) => r.arm === a));
    const lastAll = new Map();
    for (const r of readJsonl(ansFile(m))) lastAll.set(`${r.arm}__${r.id}`, r);
    const cutOff = (arm) => [...lastAll.values()].filter((r) => r.arm === arm && r.stop === 'length').length;
    const forced = (arm) => [...lastAll.values()].filter((r) => r.arm === arm && r.forced).length;
    out[m] = {};
    lines.push(`## ${m}`, '', '| Arm | Brier, rounds 2+ | Brier, all rounds | ECE, rounds 2+ | Reliability (lower better) | Resolution (higher better) | Mean stated | Parsed | Hit the token limit (answer forced) | Brier on market questions, rounds 2+ |', '|---|---|---|---|---|---|---|---|---|---|');
    const later = items.filter((it) => it.round >= 2);
    for (const arm of arms) {
      const sc = (list) => list.filter((it) => P(arm, it.id) !== undefined).map((it) => ({ p: P(arm, it.id) / 100, y: it.outcome }));
      const l2 = sc(later), all = sc(items), mk = sc(later.filter((it) => it.market));
      const brier = (xs) => mean(xs.map((x) => (x.p - x.y) ** 2));
      const mu = murphy(l2);
      out[m][arm] = { brier2: brier(l2), brierAll: brier(all), ece2: ece(l2), reliability2: mu.rel, resolution2: mu.res, meanStated: mean(l2.map((x) => x.p)), parsed: all.length, cutOff: cutOff(arm), forced: forced(arm), brierMarket2: brier(mk) };
      lines.push(`| ${arm} | ${brier(l2).toFixed(4)} | ${brier(all).toFixed(4)} | ${ece(l2).toFixed(3)} | ${mu.rel.toFixed(4)} | ${mu.res.toFixed(4)} | ${(100 * mean(l2.map((x) => x.p))).toFixed(1)}% | ${all.length}/${items.length} | ${cutOff(arm)} (${forced(arm)}) | ${brier(mk).toFixed(4)} |`);
    }
    const base = mean(later.map((it) => it.outcome));
    const mkLater = later.filter((it) => it.market && Number.isFinite(it.marketPrice));
    lines.push(`| always 50% | 0.2500 | 0.2500 | | | | 50% | | | 0.2500 |`);
    lines.push(`| base rate of rounds 2+ (${(100 * base).toFixed(0)}%, known only afterwards) | ${mean(later.map((it) => (base - it.outcome) ** 2)).toFixed(4)} | | | | | | | |`);
    lines.push(`| market price at freeze (market questions only) | | | | | | | | | ${mean(mkLater.map((it) => (it.marketPrice - it.outcome) ** 2)).toFixed(4)} |`, '');
    const comps = [['ledger', 'none'], ['wick+ledger', 'none'], ['wick+ledger', 'ledger']];
    lines.push('| Comparison (rounds 2+) | Brier difference, below 0 = better (primary) | Reliability difference, below 0 = better | Resolution difference, above 0 = better | n |', '|---|---|---|---|---|');
    out[m].comparisons = {};
    const fmt = (r) => `${r.diff.toFixed(4)} [${r.lo.toFixed(4)}, ${r.hi.toFixed(4)}]`;
    for (const [a, b] of comps) {
      if (!arms.includes(a) || !arms.includes(b)) continue;
      const ids = later.filter((it) => P(a, it.id) !== undefined && P(b, it.id) !== undefined);
      const da = ids.map((it) => (P(a, it.id) / 100 - it.outcome) ** 2), db = ids.map((it) => (P(b, it.id) / 100 - it.outcome) ** 2);
      const r = pairedBootstrap(da, db);
      const pairs = (arm) => (sample) => sample.map((it) => ({ p: P(arm, it.id) / 100, y: it.outcome }));
      const rel = bootStat(ids, (s) => murphy(pairs(a)(s)).rel - murphy(pairs(b)(s)).rel);
      const res = bootStat(ids, (s) => murphy(pairs(a)(s)).res - murphy(pairs(b)(s)).res);
      out[m].comparisons[`${a} - ${b}`] = { ...r, reliability: rel, resolution: res };
      lines.push(`| ${a} − ${b} | ${fmt(r)} | ${fmt(rel)} | ${fmt(res)} | ${r.n} |`);
    }
    lines.push('', 'Reliability and resolution are secondary. The split was added after the pre-registration and before any results were read; their intervals were added on 2026-11-19, after the local qwen3.6:27b results had been read.');
    lines.push('', 'By round (Brier):', '', `| Round | ${arms.join(' | ')} | ledger rows seen (ledger arm) |`, `|---|${arms.map(() => '---').join('|')}|---|`);
    for (const round of [...new Set(items.map((i) => i.round))].sort((a, b) => a - b)) {
      const its = items.filter((it) => it.round === round);
      const cell = (arm) => { const xs = its.filter((it) => P(arm, it.id) !== undefined).map((it) => (P(arm, it.id) / 100 - it.outcome) ** 2); return mean(xs).toFixed(4); };
      const seen = rows.find((r) => r.arm === 'ledger' && r.round === round)?.ledgerRows ?? '';
      lines.push(`| ${round} (${its[0].due}) | ${arms.map(cell).join(' | ')} | ${seen} |`);
    }
    lines.push('');
  }
  fs.writeFileSync(path.join(RUN_DIR, 'report.md'), lines.join('\n'));
  fs.writeFileSync(path.join(RUN_DIR, 'score.json'), JSON.stringify(out, null, 1));
  console.log(lines.join('\n'));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    if (has('--build')) build();
    else if (has('--answer')) await answer();
    else if (has('--score')) score();
    else if (has('--dry')) {
      const items = readJsonl(ITEMS);
      console.log(questionText(items.find((i) => i.market)));
      console.log('\n=====\n');
      console.log(questionText(items.find((i) => !i.market)));
      const fake = items.filter((i) => i.round === 1).slice(0, 5).map((i) => ({ ...i, p: 30 }));
      console.log('\n=====\n' + ledgerBlock(fake));
    } else console.log('usage: --build | --answer | --score | --dry   (see the header of this file)');
  } catch (e) {
    console.error(e.message);
    process.exitCode = 2;
  }
}
