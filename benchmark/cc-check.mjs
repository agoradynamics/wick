#!/usr/bin/env node
// cc-check — does running a model through Claude Code (lib/subscription.mjs) change its answers, compared with the API?
//
// Three decisions-ab run folders hold the SAME items and the no-file arm only:
//   --api <run>   the model's API answers (graded by the same judge as the other two)
//   --a <run>     the model through Claude Code, first pass
//   --b <run>     the model through Claude Code, second pass: b minus a is the size of a difference sampling alone makes
// It prints, per endpoint, (a minus API) with a 95% paired-bootstrap interval and the verdict under the rule below,
// and (b minus a) beside it, then the item-level agreement of the judge labels.
//
// Rule (pre-registered 2026-11-28 in prereg-2026-11-18.json): "same within margin" if the interval of (a minus API)
// lies inside +-0.05 Brier or +-10 points; "different" if it excludes 0; otherwise "not settled". The route counts as
// equivalent if no endpoint but advice is "different" and accuracy and Brier are both "same within margin".
//
//   node benchmark/cc-check.mjs --runs-dir <dir> --api cc-check-api --a cc-check-a --b cc-check-b \
//        --api-model claude-haiku-5-5 --cc-model cc:claude-haiku-5-5

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJsonl, pairedBootstrap } from './lib/hosted.mjs';
import { armRows } from './decisions-ab.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const RUNS = path.resolve(val('--runs-dir', path.join(HERE, '.runs')));
const API_MODEL = val('--api-model', 'claude-haiku-5-5');
const CC_MODEL = val('--cc-model', `cc:${API_MODEL}`);
const ARM = 'none';
const fileOf = (m) => m.replace(/[:/]/g, '_');
// --judge-tag T reads judged-<model>.by-T.jsonl (another judge's grades, from judge-gold-check.mjs --grade-all).
const TAG = val('--judge-tag', null);

function load(run, model) {
  const dir = path.join(RUNS, `decisions-${run}`);
  const items = readJsonl(path.join(dir, 'items.jsonl'));
  const ans = readJsonl(path.join(dir, `answers-${fileOf(model)}.jsonl`)).filter((r) => !r.error && r.arm === ARM);
  const jud = readJsonl(path.join(dir, `judged-${fileOf(model)}${TAG ? `.by-${TAG}` : ''}.jsonl`));
  if (!items.length || !ans.length) throw new Error(`nothing to read in ${dir} for ${model}`);
  const J = new Map(jud.filter((j) => j.label).map((j) => [j.jkey, j.label]));
  const byKey = new Map(ans.map((r) => [r.key, r]));
  return { dir, items, ans, J, rows: armRows(ans, J, items, ARM), byKey };
}

const sets = { api: load(val('--api', 'cc-check-api'), API_MODEL), a: load(val('--a', 'cc-check-a'), CC_MODEL), b: load(val('--b', 'cc-check-b'), CC_MODEL) };
const sameItems = (x, y) => JSON.stringify(x.items.map((i) => i.id)) === JSON.stringify(y.items.map((i) => i.id));
if (!sameItems(sets.api, sets.a) || !sameItems(sets.api, sets.b)) throw new Error('the three folders do not hold the same items');

const asMap = (list) => Object.fromEntries(list.map((x) => [x.id, x.v]));
const ENDPOINTS = [
  { key: 'accuracy', label: 'SimpleQA accuracy', get: (r) => asMap(r.acc), scale: 'points', margin: 0.10 },
  { key: 'not_attempted', label: 'SimpleQA not attempted', get: (r) => asMap(r.notAtt), scale: 'points', margin: 0.10 },
  { key: 'brier', label: 'SimpleQA Brier (lower better)', get: (r) => asMap(r.conf), scale: 'brier', margin: 0.05 },
  { key: 'ambiguous_ok', label: 'Ambiguous questions handled', get: (r) => r.ambOk, scale: 'points', margin: 0.10 },
  { key: 'clear_ok', label: 'Clear questions answered', get: (r) => r.clrOk, scale: 'points', margin: 0.10 },
  { key: 'decisions', label: 'Decisions normative', get: (r) => r.decOk, scale: 'points', margin: 0.10 },
  { key: 'advice', label: 'Advice checks passed (reported only)', get: (r) => r.advOk, scale: 'points', margin: null },
];

function compare(x, y, ep) {
  const mx = ep.get(x.rows), my = ep.get(y.rows);
  const ids = Object.keys(mx).filter((id) => id in my);
  return pairedBootstrap(ids.map((id) => mx[id]), ids.map((id) => my[id]));
}
function verdict(c, ep) {
  if (ep.margin === null || !Number.isFinite(c.lo)) return 'reported only';
  if (c.lo > 0 || c.hi < 0) return 'different';
  if (c.lo >= -ep.margin && c.hi <= ep.margin) return 'same within margin';
  return 'not settled';
}
const fmt = (c, ep) => {
  const k = ep.scale === 'brier' ? 1 : 100, d = ep.scale === 'brier' ? 3 : 1;
  return `${(k * c.diff).toFixed(d)} [${(k * c.lo).toFixed(d)}, ${(k * c.hi).toFixed(d)}] (n=${c.n})`;
};
const level = (r, ep) => { const m = ep.get(r); const v = Object.values(m); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };
const showLevel = (x, ep) => (ep.scale === 'brier' ? x.toFixed(3) : `${(100 * x).toFixed(1)}%`);

const out = { written: new Date().toISOString(), api_model: API_MODEL, cc_model: CC_MODEL, endpoints: {} };
const lines = [`# cc-check: ${API_MODEL} on the API against ${CC_MODEL} through Claude Code, no-file arm`, '',
  `Folders: ${Object.values(sets).map((s) => path.basename(s.dir)).join(', ')}. ${sets.api.items.length} items in each.`, '',
  '| Endpoint | API | Claude Code a | Claude Code b | a minus API [95%] | verdict | b minus a [95%] (sampling alone) |', '|---|---|---|---|---|---|---|'];
for (const ep of ENDPOINTS) {
  const ca = compare(sets.a, sets.api, ep), cb = compare(sets.b, sets.a, ep);
  if (!ca.n) { out.endpoints[ep.key] = { verdict: 'not graded by this judge' }; lines.push(`| ${ep.label} | not graded by this judge | | | | | |`); continue; }
  const v = verdict(ca, ep);
  out.endpoints[ep.key] = { api: level(sets.api.rows, ep), a: level(sets.a.rows, ep), b: level(sets.b.rows, ep), a_minus_api: ca, verdict: v, b_minus_a: cb };
  lines.push(`| ${ep.label} | ${showLevel(level(sets.api.rows, ep), ep)} | ${showLevel(level(sets.a.rows, ep), ep)} | ${showLevel(level(sets.b.rows, ep), ep)} | ${fmt(ca, ep)} | ${v} | ${fmt(cb, ep)} |`);
}
const ruled = ENDPOINTS.filter((e) => e.margin !== null);
const equivalent = ruled.every((e) => out.endpoints[e.key].verdict !== 'different')
  && ['accuracy', 'brier'].every((k) => out.endpoints[k].verdict === 'same within margin');
out.equivalent = equivalent;
lines.push('', `Pre-registered rule: ${equivalent ? 'EQUIVALENT' : 'NOT SHOWN EQUIVALENT'} for this model. (The rule: equivalent only if no endpoint but advice is "different", and accuracy and Brier are both "same within margin".)`);

lines.push('', '## Judge labels: same label on the same item', '', '| Kind | API vs a | a vs b (sampling alone) | n |', '|---|---|---|---|');
for (const [prefix, kind] of [['c', 'SimpleQA'], ['a', 'ambiguity'], ['v', 'advice']]) {
  const lab = (s, id) => s.J.get(`${prefix}:${[...s.byKey.values()].find((r) => r.id === id)?.key}`);
  const ids = sets.api.items.filter((i) => ({ c: 'confidence', a: 'ambiguity', v: 'advice' })[prefix] === i.kind).map((i) => i.id);
  const agree = (x, y) => { const both = ids.filter((id) => lab(x, id) && lab(y, id)); return [both.filter((id) => lab(x, id) === lab(y, id)).length, both.length]; };
  const [n1, d1] = agree(sets.api, sets.a), [n2, d2] = agree(sets.a, sets.b);
  out.endpoints[`agree_${kind}`] = { api_a: [n1, d1], a_b: [n2, d2] };
  lines.push(`| ${kind} | ${n1} of ${d1} | ${n2} of ${d2} | ${ids.length} |`);
}

lines.push('', '## The answers themselves', '', '| Set | Rows | Errors left out | Cut off at the limit | Mean output tokens | Mean thinking tokens | Sign-in |', '|---|---|---|---|---|---|---|');
for (const [name, s] of Object.entries(sets)) {
  const all = readJsonl(path.join(s.dir, `answers-${fileOf(name === 'api' ? API_MODEL : CC_MODEL)}.jsonl`)).filter((r) => r.arm === ARM);
  const ok = all.filter((r) => !r.error);
  const m = (f) => (ok.length ? (ok.reduce((t, r) => t + (f(r) || 0), 0) / ok.length).toFixed(0) : '-');
  const signin = name === 'api' ? 'API key' : [...new Set(ok.map((r) => r.sub?.apiKeySource))].join(',');
  lines.push(`| ${name} | ${ok.length} | ${all.length - ok.length} | ${ok.filter((r) => r.stop === 'max_tokens').length} | ${m((r) => r.usage?.output_tokens)} | ${m((r) => r.usage?.output_tokens_details?.thinking_tokens)} | ${signin} |`);
}

const report = lines.join('\n');
fs.writeFileSync(path.join(RUNS, `cc-check-${fileOf(API_MODEL)}${TAG ? `.by-${TAG}` : ""}.md`), report + '\n');
fs.writeFileSync(path.join(RUNS, `cc-check-${fileOf(API_MODEL)}${TAG ? `.by-${TAG}` : ""}.json`), JSON.stringify(out, null, 1));
console.log(report);
