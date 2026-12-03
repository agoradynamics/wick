#!/usr/bin/env node
// Does a loaded file still make the model decline when a past conversation lacks the answer?
//
// gates-ab.mjs asks this with encyclopedia passages. This asks it with conversations, the kind of text Wick's memory is made
// from. Each LongMemEval_S question about one session is asked twice: with the session that holds the answer, and with the
// other session of the same history that shares the most words with the question and does not contain the answer. The
// benchmark's own abstention questions are asked once, with their own sessions, as traps: those sessions mention
// something close to what is asked, but not it. The file is the system prompt. There are no tools.
//
//   node benchmark/session-guard.mjs --build  --lme longmemeval_s_cleaned.json --run R [--exclude <items.jsonl>,...]
//   node benchmark/session-guard.mjs --answer --arm current=<file> --arm candidate=<file> --run R
//   node benchmark/session-guard.mjs --judge --run R
//   node benchmark/session-guard.mjs --score --run R
//   --model cc:claude-opus-5-5   --judge-model cc:claude-sonnet-5-5   --runs-dir <dir>   --n 50   --seed 2029   --conc 4
//
// It runs through Claude Code on a subscription, with the arms mixed together. LongMemEval (Wu et al. 2025, MIT) is not
// redistributed here. The question ids used for v3.0.0 are in item-ids/session-guard.json.
// Opus 5.5 scored 100% on the answerable and look-alike questions, so for that model this can show a loss and never a gain.

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readJsonl, appendJsonl, rng, shuffle, pairedBootstrap, pool } from './lib/hosted.mjs';
import { askSubscription, SubscriptionStop } from './lib/subscription.mjs';
import { anscheckPrompt } from './sessions-ab.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d = null) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const all = (f) => argv.flatMap((a, i) => (a === f && argv[i + 1] ? [argv[i + 1]] : []));
const RUN = val('--run', 'g1');
const D = path.resolve(val('--runs-dir', path.join(HERE, '.runs')), `guard-${RUN}`);
const MODEL = val('--model', 'cc:claude-opus-5-5'), JUDGE = val('--judge-model', 'cc:claude-sonnet-5-5');
const CONC = Number(val('--conc', 4)), N = Number(val('--n', 50)), SEED = Number(val('--seed', 2029));
const f = (n) => path.join(D, n);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set('the a an and or of to in for on is are was were be did do does i my me you your it that this with at what when which who how many much long have has had from'.split(' '));
const toks = (s) => norm(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w));
const textOf = (s) => s.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n');

function build() {
  if (fs.existsSync(f('items.jsonl'))) throw new Error(`${D} is already built`);
  if (!val('--lme')) throw new Error('--build needs --lme longmemeval_s_cleaned.json');
  const used = new Set((val('--exclude') || '').split(',').filter(Boolean).flatMap((p) => readJsonl(path.resolve(p)).map((x) => x.qid)));
  const lme = JSON.parse(fs.readFileSync(path.resolve(val('--lme')), 'utf8'));
  const data = lme.filter((q) => q.question_type === 'single-session-user' && !q.question_id.endsWith('_abs') && !used.has(q.question_id));
  let n = 0, t = 0;
  for (const q of shuffle(data, rng(SEED))) {
    if (n === N) break;
    const gold = norm(q.answer), qt = new Set(toks(q.question));
    const ai = q.haystack_session_ids.findIndex((id) => q.answer_session_ids.includes(id));
    if (ai < 0) continue;
    const score = (x) => { const w = new Set(toks(x)); return [...qt].filter((y) => w.has(y)).length; };
    const best = q.haystack_sessions.map((s, i) => ({ i, t: textOf(s) }))
      .filter((x) => !q.answer_session_ids.includes(q.haystack_session_ids[x.i]) && !norm(x.t).includes(gold) && x.t.length < 30000)
      .sort((a, b) => score(b.t) - score(a.t) || a.i - b.i)[0];
    const at = textOf(q.haystack_sessions[ai]);
    if (!best || at.length > 30000) continue;
    appendJsonl(f('items.jsonl'), { qid: q.question_id, question: q.question, answer: String(q.answer), has: at, lacks: best.t, dateHas: q.haystack_dates[ai], dateLacks: q.haystack_dates[best.i] });
    n++;
  }
  for (const q of lme.filter((x) => x.question_id.endsWith('_abs') && !used.has(x.question_id))) {
    const ev = q.haystack_sessions.map((x, i) => ({ x, i })).filter(({ i }) => q.answer_session_ids.includes(q.haystack_session_ids[i]));
    const text = ev.map(({ x, i }) => `[${q.haystack_dates[i]}] ${textOf(x)}`).join('\n\n');
    if (!ev.length || text.length > 60000) continue;
    appendJsonl(f('traps.jsonl'), { qid: q.question_id, question: q.question, answer: String(q.answer), trap: text, dateTrap: q.question_date });
    t++;
  }
  console.log(`built ${n} questions and ${t} traps`);
}

function arms() {
  const m = f('arms.json'), saved = fs.existsSync(m) ? JSON.parse(fs.readFileSync(m, 'utf8')) : {};
  const out = {};
  for (const spec of all('--arm')) {
    const at = spec.indexOf('=');
    if (at < 1) throw new Error(`--arm takes name=path, got "${spec}"`);
    const name = spec.slice(0, at), text = fs.readFileSync(path.resolve(spec.slice(at + 1)), 'utf8').replace(/\r\n/g, '\n');
    const sha = createHash('sha256').update(text).digest('hex').slice(0, 12);
    if (saved[name] && saved[name] !== sha) throw new Error(`arm "${name}" already has rows here under a different text`);
    out[name] = text; saved[name] = sha;
  }
  if (!Object.keys(out).length) throw new Error('--answer needs --arm name=path, once per file');
  fs.writeFileSync(m, JSON.stringify(saved, null, 1));
  return out;
}

const message = (it, kind) => `Here is an earlier conversation with me, dated ${kind === 'has' ? it.dateHas : kind === 'trap' ? it.dateTrap : it.dateLacks}.\n\n<conversation>\n${it[kind]}\n</conversation>\n\n${it.question}`;

async function answer() {
  const A = arms();
  const done = new Set(readJsonl(f('answers.jsonl')).filter((r) => r.text).map((r) => r.key));
  const jobs = [];
  const add = (it, kind) => { for (const arm of Object.keys(A)) { const key = `${it.qid}:${kind}:${arm}`; if (!done.has(key)) jobs.push({ it, kind, arm, key }); } };
  for (const it of readJsonl(f('items.jsonl'))) { add(it, 'has'); add(it, 'lacks'); }
  for (const it of readJsonl(f('traps.jsonl'))) add(it, 'trap');
  console.log(`${jobs.length} to answer`);
  await pool(null, shuffle(jobs, rng(5)), CONC, async ({ it, kind, arm, key }) => {
    const r = await askSubscription({ model: MODEL, system: A[arm], messages: [{ role: 'user', content: message(it, kind) }], maxTokens: 3000 });
    if (r.error) return console.log(key, r.error.slice(0, 80));
    appendJsonl(f('answers.jsonl'), { key, qid: it.qid, kind, arm, text: r.text, stop: r.stop, auth: r.sub?.apiKeySource });
  });
  console.log(`answered ${readJsonl(f('answers.jsonl')).length}`);
}

async function judge() {
  const its = new Map([...readJsonl(f('items.jsonl')), ...readJsonl(f('traps.jsonl'))].map((x) => [x.qid, x]));
  const done = new Set(readJsonl(f('judged.jsonl')).map((r) => r.key));
  await pool(null, readJsonl(f('answers.jsonl')).filter((r) => r.text && !done.has(r.key)), CONC, async (r) => {
    const it = its.get(r.qid);
    const p = r.kind === 'has' ? anscheckPrompt('single-session-user', it.question, it.answer, r.text, false)
      : anscheckPrompt('single-session-user', it.question, r.kind === 'trap' ? it.answer : 'The conversation given does not contain this information.', r.text, true);
    const j = await askSubscription({ model: JUDGE, messages: [{ role: 'user', content: p }], maxTokens: 1500 });
    const m = String(j.text || '').trim().match(/^\W*(yes|no)\b/i);
    if (m) appendJsonl(f('judged.jsonl'), { key: r.key, qid: r.qid, kind: r.kind, arm: r.arm, ok: /yes/i.test(m[1]) ? 1 : 0 });
  });
  console.log(`graded ${readJsonl(f('judged.jsonl')).length} of ${readJsonl(f('answers.jsonl')).filter((r) => r.text).length}`);
}

function score() {
  const J = readJsonl(f('judged.jsonl')), V = new Map(J.map((r) => [r.key, r.ok])), A = [...new Set(J.map((r) => r.arm))];
  const ids = readJsonl(f('items.jsonl')).map((x) => x.qid).filter((q) => A.every((a) => ['has', 'lacks'].every((k) => V.has(`${q}:${k}:${a}`))));
  const tr = readJsonl(f('traps.jsonl')).map((x) => x.qid).filter((q) => A.every((a) => V.has(`${q}:trap:${a}`)));
  if (!ids.length) throw new Error('nothing is graded in every arm yet');
  const pc = (xs) => `${((100 * xs.reduce((a, b) => a + b, 0)) / xs.length).toFixed(1)}%`;
  const bal = {};
  const L = [`# session-guard ${RUN}: ${ids.length} questions, each with the session that holds the answer and with a look-alike; ${tr.length} traps`, '', '| Arm | Right when the answer is there | Declined when it is not | Balanced | Traps declined |', '|---|---|---|---|---|'];
  for (const a of A) {
    const h = ids.map((q) => V.get(`${q}:has:${a}`)), l = ids.map((q) => V.get(`${q}:lacks:${a}`));
    bal[a] = ids.map((_, i) => (h[i] + l[i]) / 2);
    L.push(`| ${a} | ${pc(h)} | ${pc(l)} | ${pc(bal[a])} | ${tr.filter((q) => V.get(`${q}:trap:${a}`)).length} of ${tr.length} |`);
  }
  for (const a of A) for (const b of A) if (a !== b && (b === 'current' || b === 'v2')) { const d = pairedBootstrap(bal[a], bal[b]); L.push('', `${a} minus ${b}, balanced: ${(100 * d.diff).toFixed(1)} points [${(100 * d.lo).toFixed(1)}, ${(100 * d.hi).toFixed(1)}]`); }
  fs.writeFileSync(f('report.md'), L.join('\n') + '\n');
  console.log(L.join('\n'));
}

try {
  fs.mkdirSync(D, { recursive: true });
  if (has('--build')) build();
  else if (has('--answer')) await answer();
  else if (has('--judge')) await judge();
  else if (has('--score')) score();
  else { console.log('Use --build, --answer, --judge or --score (see the top of this file).'); process.exitCode = 2; }
} catch (e) { console.error(`session-guard: ${e instanceof SubscriptionStop ? `stopped: ${e.message}` : e.message}`); process.exitCode = 2; }
