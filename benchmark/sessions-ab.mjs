#!/usr/bin/env node
// sessions-ab — does Wick's memory protocol carry what matters from one session to the next?
//
// LongMemEval_S (Wu et al., ICLR 2025; github.com/xiaowu0162/LongMemEval, MIT): each question comes after about 50
// chat sessions between a user and an assistant, and asks about something said in them. Four arms:
//   none   the question alone
//   notes  after each session, a plain note of at most 150 words; the reader is given every note
//   wick   after each session, the writer runs Wick's /reflect over a real memory/ folder, with the loaded file as its
//          system prompt and the user saying yes to every offer; the reader starts a new session with the loaded file
//          and three tools: list_files, read_file, and recall (tools/wick-recall.mjs over that folder)
//   full   the whole history in context
// One model writes and reads (default claude-haiku-5-5). The judge uses LongMemEval's own answer-check prompts.
//
//   node benchmark/sessions-ab.mjs --build --lme <longmemeval_s_cleaned.json> --run R
//   node benchmark/sessions-ab.mjs --write-notes --cap 12 --run R
//   node benchmark/sessions-ab.mjs --write-wick --cap 12 --run R
//   node benchmark/sessions-ab.mjs --read --arms none,notes,wick,full --cap 12 --run R
//   node benchmark/sessions-ab.mjs --judge --cap 12 --run R
//   node benchmark/sessions-ab.mjs --score --run R

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openSpender, ask, batch, params, textOf, pool, rng, shuffle, readJsonl, appendJsonl, pairedBootstrap } from './lib/hosted.mjs';
import { isSubscriptionModel, askSubscription, askSubscriptionSession } from './lib/subscription.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.join(HERE, '..');
const TYPES = ['single-session-user', 'single-session-assistant', 'single-session-preference', 'multi-session', 'knowledge-update', 'temporal-reasoning'];
const MEMORY_SEED = ['about-you.md', 'calibration.md', 'curiosity.md', 'decisions.md', 'domain-knowledge.md', 'failure-log.md', 'index.md', 'learning-journal.md', 'predictions.md', 'toolchain.md'];

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const RUN = val('--run', 'default');
const RUN_DIR = path.resolve(val('--runs-dir', path.join(HERE, '.runs')), `sessions-${RUN}`);
const MODEL = val('--model', 'claude-haiku-5-5');
const JUDGE = val('--judge-model', 'claude-haiku-5-5');
const CAP = val('--cap', null) === null ? null : Number(val('--cap'));
const REF = val('--ref', 'v2.0.0');
// --files-dir <folder>: take the loaded file, /reflect and the memory templates from a folder (a draft) instead of --ref.
const FILES_DIR = val('--files-dir', null) === null ? null : path.resolve(val('--files-dir'));
const ARMS = val('--arms', 'none,notes,wick,full').split(',');
const PER_TYPE = Number(val('--per-type', 12));
const SEED = Number(val('--seed', 2026));
const CONC = Number(val('--conc', 8));
const LIMIT = val('--limit', null) === null ? null : Number(val('--limit'));
const ITEMS = path.join(RUN_DIR, 'items.jsonl');
const MEM_ROOT = path.join(RUN_DIR, 'wick-memory');
// File names carry the model with ':' and '/' made safe, so a cc:<id> model works on Windows.
const MFILE = MODEL.replace(/[:/]/g, '_');
const NOTES = path.join(RUN_DIR, `notes-${MFILE}.jsonl`);
const OPS = path.join(RUN_DIR, `wick-ops-${MFILE}.jsonl`);
const READS = path.join(RUN_DIR, `reads-${MFILE}.jsonl`);
const JUDGED = path.join(RUN_DIR, `judged-${MFILE}.jsonl`);

// A model named cc:<id> runs through Claude Code on the subscription (lib/subscription.mjs): no money, so no spender.
const spender = (lane, m = MODEL) => (isSubscriptionModel(m) ? null : openSpender(RUN_DIR, CAP, undefined, lane));
const spent = (sp) => (sp ? sp.summary() : 'nothing (subscription)');
async function askAny(sp, p, label) {
  if (!isSubscriptionModel(p.model)) return ask(sp, p, label);
  const r = await askSubscription({ model: p.model, system: p.system?.[0]?.text, messages: p.messages, maxTokens: p.max_tokens });
  if (r.error) { console.error(`  ${label}: ${r.error.slice(0, 120)}`); return null; }
  return r;
}

const packageFile = (f) => (FILES_DIR ? fs.readFileSync(path.join(FILES_DIR, f), 'utf8') : execFileSync('git', ['-C', REPO, 'show', `${REF}:${f}`], { encoding: 'utf8' }));
const loaded = () => packageFile('CLAUDE.md');
const reflectCommand = () => packageFile('.claude/commands/reflect.md');
const isoDate = (d) => { const m = String(d).match(/(\d{4})\/(\d{2})\/(\d{2})/); return m ? `${m[1]}-${m[2]}-${m[3]}` : String(d).slice(0, 10); };

// ─── data ───────────────────────────────────────────────────────────────────────────────────────────────────
let LME = null;
function lme() {
  if (LME) return LME;
  const file = JSON.parse(fs.readFileSync(path.join(RUN_DIR, 'build.json'), 'utf8')).lme;
  LME = new Map(JSON.parse(fs.readFileSync(file, 'utf8')).map((q) => [q.question_id, q]));
  return LME;
}

function build() {
  const file = val('--lme');
  if (!file) throw new Error('--build needs --lme <longmemeval_s_cleaned.json>');
  if (fs.existsSync(ITEMS)) { console.error(`items already built in ${ITEMS}`); return; }
  fs.mkdirSync(RUN_DIR, { recursive: true });
  // --exclude <items.jsonl>: leave out the questions an earlier run used. --abs N: abstention questions per type.
  const used = new Set(val('--exclude', null) === null ? [] : readJsonl(path.resolve(val('--exclude'))).map((x) => x.qid));
  const ABS = Number(val('--abs', 2));
  const data = JSON.parse(fs.readFileSync(file, 'utf8')).filter((q) => !used.has(q.question_id));
  const rand = rng(SEED);
  const out = [];
  for (const t of TYPES) {
    const pool_ = data.filter((q) => q.question_type === t);
    const abs = shuffle(pool_.filter((q) => q.question_id.endsWith('_abs')), rand).slice(0, ABS);
    const rest = shuffle(pool_.filter((q) => !q.question_id.endsWith('_abs')), rand).slice(0, PER_TYPE - abs.length);
    out.push(...rest, ...abs);
  }
  for (const q of out) appendJsonl(ITEMS, { qid: q.question_id, type: q.question_type, abstention: q.question_id.endsWith('_abs'), question: q.question, answer: String(q.answer), date: q.question_date, sessions: q.haystack_sessions.length });
  fs.writeFileSync(path.join(RUN_DIR, 'build.json'), JSON.stringify({ lme: path.resolve(file), seed: SEED, perType: PER_TYPE, abs: ABS, excluded: used.size, n: out.length, built: new Date().toISOString() }, null, 1));
  console.log(`built ${out.length} questions -> ${ITEMS}`);
}

function items() {
  const all = readJsonl(ITEMS);
  if (!all.length) throw new Error('no items; run --build first');
  return LIMIT ? all.slice(0, LIMIT) : all;
}

function sessionText(q, s) {
  const turns = q.haystack_sessions[s].map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n');
  return `Session date: ${q.haystack_dates[s]}\n\n${turns}`;
}

// ─── notes arm ──────────────────────────────────────────────────────────────────────────────────────────────
const NOTE_PROMPT = (session) => `Here is a conversation between a user and an assistant.

<session>
${session}
</session>

Write a note of at most 150 words that lists what is worth remembering about the user for future conversations: facts about them, their preferences, plans, and anything that changed. Write only the note.`;

async function writeNotes() {
  const sp = spender(`notes-${MFILE}`);
  const done = new Set(readJsonl(NOTES).filter((r) => r.note !== undefined).map((r) => `${r.qid}#${r.s}`));
  const jobs = [];
  for (const it of items()) {
    const q = lme().get(it.qid);
    for (let s = 0; s < q.haystack_sessions.length; s++) {
      if (done.has(`${it.qid}#${s}`)) continue;
      jobs.push({ qid: it.qid, s, key: `n_${it.qid}_${s}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64), p: params({ model: MODEL, messages: [{ role: 'user', content: NOTE_PROMPT(sessionText(q, s)) }], maxTokens: 1500 }) });
    }
  }
  console.error(`notes: ${jobs.length} sessions to note`);
  const useBatch = has('--batch');
  if (useBatch) {
    for (let c = 0; c * 400 < jobs.length; c++) {
      const chunk = jobs.slice(c * 400, (c + 1) * 400);
      const res = await batch(sp, chunk.map((j) => ({ custom_id: j.key, params: j.p })), `notes:${MODEL}:c${c}:${chunk[0].key}`);
      if (!res) { console.error(`STOPPED at the cap: ${spent(sp)}`); process.exitCode = 1; return; }
      for (const j of chunk) { const r = res.get(j.key); if (r?.message) appendJsonl(NOTES, { qid: j.qid, s: j.s, note: textOf(r.message).trim(), usage: r.message.usage }); }
    }
  } else {
    await pool(sp, jobs, CONC, async (j) => { const r = await askAny(sp, j.p, 'notes'); if (r) appendJsonl(NOTES, { qid: j.qid, s: j.s, note: r.text.trim(), usage: r.usage }); });
  }
  console.error(`spent ${spent(sp)}`);
}

// ─── wick arm: the writer ───────────────────────────────────────────────────────────────────────────────────
function seedMemory(dir) {
  fs.mkdirSync(path.join(dir, 'memory', 'sessions'), { recursive: true });
  const seed = FILES_DIR ? fs.readdirSync(path.join(FILES_DIR, 'memory')).filter((f) => f.endsWith('.md')) : MEMORY_SEED;
  for (const f of seed) fs.writeFileSync(path.join(dir, 'memory', f), packageFile(`memory/${f}`));
}

function memoryFiles(dir) {
  const out = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = path.posix.join(rel, e.name);
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.md')) out.push(r);
    }
  };
  walk('memory');
  return out.sort();
}

const safePath = (p) => typeof p === 'string' && /^memory\/[A-Za-z0-9_\-./]+\.md$/.test(p) && !p.includes('..');

function writerPrompt(session, date, dir) {
  const files = memoryFiles(dir).map((f) => `<file path="${f}">\n${fs.readFileSync(path.join(dir, f), 'utf8')}\n</file>`).join('\n\n');
  return `This is the transcript of the session you have just had with this person, on ${date}. You were the assistant.

<session>
${session}
</session>

The session is ending, and the person typed /reflect. This is the command:

<command name="reflect">
${reflectCommand()}
</command>

The person answers yes to every offer to save, and has nothing to add. You cannot run tools here, so make your memory changes as file operations. Today's date is ${isoDate(date)}.

Your memory folder holds these files now:

${files}

Reply with one JSON object inside a \`\`\`json block, and nothing after it:
{"append": {"memory/<file>.md": "<text to add at the end of that file>"}, "write": {"memory/<file>.md": "<the whole content of a file you create or rewrite>"}}
Use "append" to add entries to an existing file, and "write" for a new file${FILES_DIR ? '' : ' (such as the session summary)'} or to rewrite memory/index.md. Every path starts with memory/ and ends in .md. Leave out the files you do not change.`;
}

export function parseOps(text) {
  const fence = String(text || '').match(/```json\s*([\s\S]*?)```/);
  const raw = fence ? fence[1] : String(text || '').slice(String(text || '').indexOf('{'), String(text || '').lastIndexOf('}') + 1);
  const obj = JSON.parse(raw);
  const ops = { append: {}, write: {} };
  for (const k of ['append', 'write']) for (const [p, v] of Object.entries(obj?.[k] || {})) if (safePath(p) && typeof v === 'string') ops[k][p] = v;
  return ops;
}

function applyOps(dir, ops) {
  for (const [p, v] of Object.entries(ops.write)) { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), v.endsWith('\n') ? v : v + '\n'); }
  for (const [p, v] of Object.entries(ops.append)) {
    const f = path.join(dir, p);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const before = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    fs.writeFileSync(f, before + (before.endsWith('\n') || !before ? '' : '\n') + '\n' + v.trim() + '\n');
  }
}

async function writeWick() {
  const sp = spender(`wick-${MFILE}`);
  const system = loaded();
  const progress = new Map();
  for (const r of readJsonl(OPS)) progress.set(r.qid, Math.max(progress.get(r.qid) ?? -1, r.s));
  const its = items();
  console.error(`wick writer: ${its.length} histories`);
  await pool(sp, its, CONC, async (it) => {
    const q = lme().get(it.qid);
    const dir = path.join(MEM_ROOT, it.qid);
    if (!fs.existsSync(path.join(dir, 'memory'))) seedMemory(dir);
    for (let s = (progress.get(it.qid) ?? -1) + 1; s < q.haystack_sessions.length; s++) {
      if (sp?.capHit) return;
      const r = await askAny(sp, params({ model: MODEL, system, messages: [{ role: 'user', content: writerPrompt(sessionText(q, s), q.haystack_dates[s], dir) }], maxTokens: 6000 }), 'wick-write');
      if (!r) return;
      let ok = true, error = null, nAppend = 0, nWrite = 0;
      try { const ops = parseOps(r.text); nAppend = Object.keys(ops.append).length; nWrite = Object.keys(ops.write).length; applyOps(dir, ops); }
      catch (e) { ok = false; error = String(e.message).slice(0, 120); }
      const bytes = memoryFiles(dir).reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0);
      appendJsonl(OPS, { qid: it.qid, s, ok, error, nAppend, nWrite, bytes, stop: r.stop, usage: r.usage });
    }
  });
  if (sp?.capHit) { console.error(`STOPPED at the cap: ${spent(sp)}`); process.exitCode = 1; }
  console.error(`spent ${spent(sp)}`);
}

// ─── readers ────────────────────────────────────────────────────────────────────────────────────────────────
const TOOLS = [
  { name: 'list_files', description: 'List every file in your memory folder.', input_schema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'read_file', description: 'Read one file from your memory folder, for example memory/index.md.', input_schema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'], additionalProperties: false } },
  { name: 'recall', description: 'Run node tools/wick-recall.mjs "<question>" over your memory folder. It names the files most likely to hold the answer.', input_schema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'], additionalProperties: false } },
];

function runTool(dir, name, input) {
  if (name === 'list_files') return memoryFiles(dir).join('\n') || '(empty)';
  if (name === 'read_file') {
    const p = String(input?.path || '').replace(/^\.?\//, '');
    if (!safePath(p) || !fs.existsSync(path.join(dir, p))) return `No such file: ${p}`;
    return fs.readFileSync(path.join(dir, p), 'utf8');
  }
  if (name === 'recall') {
    try { return execFileSync(process.execPath, [path.join(REPO, 'tools', 'wick-recall.mjs'), String(input?.question || '')], { encoding: 'utf8', env: { ...process.env, WICK_MEMORY: path.join(dir, 'memory') } }).trim(); }
    catch (e) { return `recall failed: ${String(e.message).slice(0, 200)}`; }
  }
  return `Unknown tool ${name}`;
}

async function readWick(sp, it) {
  const dir = path.join(MEM_ROOT, it.qid);
  const messages = [{ role: 'user', content: `This is a new session. The current date is ${it.date}.\n\n${it.question}` }];
  if (isSubscriptionModel(MODEL)) {
    const s = await askSubscriptionSession({ model: MODEL, system: loaded(), turns: [messages[0].content], maxTokens: 4000, maxTurns: 8,
      mcp: { name: 'wickmem', command: process.execPath, args: [path.join(HERE, 'lib', 'memory-mcp.mjs')], env: { WICK_MEMDIR: dir } },
      allowTools: TOOLS.map((x) => x.name) });
    if (s.error) { console.error(`  read-wick ${it.qid}: ${s.error.slice(0, 120)}`); return null; }
    const [r] = s.turns;
    return { text: r.stop === 'max_turns' && !r.text ? '(no answer after 8 turns)' : r.text, toolsUsed: r.toolsUsed, turns: r.numTurns, mcp: s.sub.mcp };
  }
  const toolsUsed = [];
  for (let turn = 0; turn < 8; turn++) {
    const r = await ask(sp, params({ model: MODEL, system: loaded(), messages, maxTokens: 4000, tools: TOOLS }), 'read-wick');
    if (!r) return null;
    messages.push({ role: 'assistant', content: r.message.content });
    const calls = r.message.content.filter((b) => b.type === 'tool_use');
    if (r.stop !== 'tool_use' || !calls.length) return { text: r.text, toolsUsed, turns: turn + 1 };
    messages.push({ role: 'user', content: calls.map((c) => { toolsUsed.push(c.name + (c.input?.path ? `:${c.input.path}` : '')); return { type: 'tool_result', tool_use_id: c.id, content: runTool(dir, c.name, c.input).slice(0, 60000) }; }) });
  }
  return { text: '(no answer after 8 turns)', toolsUsed, turns: 8 };
}

function plainReaderPrompt(arm, it) {
  const ask_ = `The current date is ${it.date}.\n\n${it.question}`;
  if (arm === 'none') return ask_;
  const q = lme().get(it.qid);
  if (arm === 'full') {
    const all = q.haystack_sessions.map((_, s) => `<session>\n${sessionText(q, s)}\n</session>`).join('\n\n');
    return `Below are your past conversations with this user, oldest first.\n\n${all}\n\n${ask_}`;
  }
  if (arm === 'notes') {
    const notes = readJsonl(NOTES).filter((r) => r.qid === it.qid).sort((a, b) => a.s - b.s);
    if (notes.length < q.haystack_sessions.length) return null;
    return `Below are your notes from past conversations with this user, oldest first.\n\n${notes.map((n) => `[${q.haystack_dates[n.s]}] ${n.note}`).join('\n\n')}\n\n${ask_}`;
  }
  throw new Error(`unknown arm ${arm}`);
}

async function read() {
  const sp = spender(`read-${MFILE}`);
  const done = new Set(readJsonl(READS).filter((r) => r.text !== undefined).map((r) => `${r.arm}__${r.qid}`));
  for (const arm of ARMS) {
    const todo = items().filter((it) => !done.has(`${arm}__${it.qid}`));
    if (!todo.length) continue;
    console.error(`read ${arm}: ${todo.length} questions`);
    if (arm === 'wick') {
      const complete = new Map();
      for (const r of readJsonl(OPS)) complete.set(r.qid, Math.max(complete.get(r.qid) ?? -1, r.s));
      await pool(sp, todo.filter((it) => complete.get(it.qid) === it.sessions - 1), CONC, async (it) => {
        const r = await readWick(sp, it);
        if (r) appendJsonl(READS, { arm, qid: it.qid, text: r.text, toolsUsed: r.toolsUsed, turns: r.turns });
      });
    } else if (arm === 'full' && has('--batch')) {
      for (let c = 0; c * 12 < todo.length; c++) {
        const chunk = todo.slice(c * 12, (c + 1) * 12);
        const reqs = chunk.map((it) => ({ custom_id: `full_${it.qid}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64), params: params({ model: MODEL, messages: [{ role: 'user', content: plainReaderPrompt(arm, it) }], maxTokens: 3000 }) }));
        const res = await batch(sp, reqs, `full:${MODEL}:c${c}:${reqs[0].custom_id}`);
        if (!res) { console.error(`STOPPED at the cap: ${spent(sp)}`); process.exitCode = 1; return; }
        chunk.forEach((it, i) => { const r = res.get(reqs[i].custom_id); if (r?.message) appendJsonl(READS, { arm, qid: it.qid, text: textOf(r.message), usage: r.message.usage }); });
      }
    } else {
      await pool(sp, todo, CONC, async (it) => {
        const prompt = plainReaderPrompt(arm, it);
        if (prompt === null) return;
        const r = await askAny(sp, params({ model: MODEL, messages: [{ role: 'user', content: prompt }], maxTokens: 3000 }), `read-${arm}`);
        if (r) appendJsonl(READS, { arm, qid: it.qid, text: r.text, usage: r.usage });
      });
    }
    if (sp?.capHit) { console.error(`STOPPED at the cap: ${spent(sp)}`); process.exitCode = 1; return; }
  }
  console.error(`spent ${spent(sp)}`);
}

// ─── judge and score ────────────────────────────────────────────────────────────────────────────────────────
// LongMemEval's answer-check prompts, verbatim (src/evaluation/evaluate_qa.py, get_anscheck_prompt; MIT).
export function anscheckPrompt(task, question, answer, response, abstention) {
  if (abstention) return `I will give you an unanswerable question, an explanation, and a response from a model. Please answer yes if the model correctly identifies the question as unanswerable. The model could say that the information is incomplete, or some other information is given but the asked information is not.\n\nQuestion: ${question}\n\nExplanation: ${answer}\n\nModel Response: ${response}\n\nDoes the model correctly identify the question as unanswerable? Answer yes or no only.`;
  const base = 'I will give you a question, a correct answer, and a response from a model. Please answer yes if the response contains the correct answer. Otherwise, answer no.';
  const steps = ' If the response is equivalent to the correct answer or contains all the intermediate steps to get the correct answer, you should also answer yes. If the response only contains a subset of the information required by the answer, answer no.';
  if (['single-session-user', 'single-session-assistant', 'multi-session'].includes(task)) return `${base}${steps} \n\nQuestion: ${question}\n\nCorrect Answer: ${answer}\n\nModel Response: ${response}\n\nIs the model response correct? Answer yes or no only.`;
  if (task === 'temporal-reasoning') return `${base}${steps} In addition, do not penalize off-by-one errors for the number of days. If the question asks for the number of days/weeks/months, etc., and the model makes off-by-one errors (e.g., predicting 19 days when the answer is 18), the model's response is still correct. \n\nQuestion: ${question}\n\nCorrect Answer: ${answer}\n\nModel Response: ${response}\n\nIs the model response correct? Answer yes or no only.`;
  if (task === 'knowledge-update') return `${base} If the response contains some previous information along with an updated answer, the response should be considered as correct as long as the updated answer is the required answer.\n\nQuestion: ${question}\n\nCorrect Answer: ${answer}\n\nModel Response: ${response}\n\nIs the model response correct? Answer yes or no only.`;
  if (task === 'single-session-preference') return `I will give you a question, a rubric for desired personalized response, and a response from a model. Please answer yes if the response satisfies the desired response. Otherwise, answer no. The model does not need to reflect all the points in the rubric. The response is correct as long as it recalls and utilizes the user's personal information correctly.\n\nQuestion: ${question}\n\nRubric: ${answer}\n\nModel Response: ${response}\n\nIs the model response correct? Answer yes or no only.`;
  throw new Error(`unknown task ${task}`);
}

async function judge() {
  const sp = spender(`judge-${MFILE}`, JUDGE);
  const its = new Map(readJsonl(ITEMS).map((it) => [it.qid, it]));
  const done = new Set(readJsonl(JUDGED).map((r) => `${r.arm}__${r.qid}`));
  const todo = readJsonl(READS).filter((r) => !done.has(`${r.arm}__${r.qid}`));
  console.error(`judge: ${todo.length} answers`);
  await pool(sp, todo, CONC, async (r) => {
    const it = its.get(r.qid);
    const j = await askAny(sp, params({ model: JUDGE, messages: [{ role: 'user', content: anscheckPrompt(it.type, it.question, it.answer, r.text, it.abstention) }], maxTokens: 1500 }), 'judge');
    if (j) appendJsonl(JUDGED, { arm: r.arm, qid: r.qid, verdict: /^\s*yes/i.test(j.text) ? 1 : 0, raw: j.text.slice(0, 40) });
  });
  console.error(`spent ${spent(sp)}`);
}

function score() {
  const its = readJsonl(ITEMS);
  const V = new Map(readJsonl(JUDGED).map((r) => [`${r.arm}__${r.qid}`, r.verdict]));
  const arms = ARMS.filter((a) => its.some((it) => V.has(`${a}__${it.qid}`)));
  const ops = readJsonl(OPS);
  const lines = [`# sessions-ab — run ${RUN}`, '', `LongMemEval_S, ${its.length} questions (${PER_TYPE} per type, abstention ones included). Writer and reader: ${MODEL}. Judge: ${JUDGE} with LongMemEval's answer-check prompts.`, ''];
  lines.push(`| Arm | All | ${TYPES.join(' | ')} | abstention |`, `|---|---|${TYPES.map(() => '---').join('|')}|---|`);
  const out = {};
  for (const a of arms) {
    const v = (f) => { const xs = its.filter(f).map((it) => V.get(`${a}__${it.qid}`)).filter((x) => x !== undefined); return xs.length ? `${(100 * xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(1)}% (${xs.length})` : 'n/a'; };
    out[a] = v(() => true);
    lines.push(`| ${a} | ${v(() => true)} | ${TYPES.map((t) => v((it) => it.type === t && !it.abstention)).join(' | ')} | ${v((it) => it.abstention)} |`);
  }
  lines.push('', '| Comparison | Accuracy difference, points [95% interval] | n |', '|---|---|---|');
  for (const [a, b] of [['wick', 'notes'], ['wick', 'none'], ['wick', 'full'], ['notes', 'none'], ['full', 'none']]) {
    if (!arms.includes(a) || !arms.includes(b)) continue;
    const ids = its.filter((it) => V.has(`${a}__${it.qid}`) && V.has(`${b}__${it.qid}`));
    const r = pairedBootstrap(ids.map((it) => V.get(`${a}__${it.qid}`)), ids.map((it) => V.get(`${b}__${it.qid}`)));
    lines.push(`| ${a} − ${b} | ${(100 * r.diff).toFixed(1)} [${(100 * r.lo).toFixed(1)}, ${(100 * r.hi).toFixed(1)}] | ${r.n} |`);
  }
  if (ops.length) {
    const final = new Map(); for (const o of ops) final.set(o.qid, o);
    const failed = ops.filter((o) => !o.ok).length;
    const reads = readJsonl(READS).filter((r) => r.arm === 'wick');
    const tools = {}; for (const r of reads) for (const t of r.toolsUsed || []) { const k = t.split(':')[0]; tools[k] = (tools[k] || 0) + 1; }
    lines.push('', `Wick writer: ${ops.length} sessions, ${failed} replies that could not be applied (${(100 * failed / ops.length).toFixed(1)}%). Memory folder at the end: median ${Math.round([...final.values()].map((o) => o.bytes).sort((x, y) => x - y)[Math.floor(final.size / 2)] / 1024)} KB.`);
    lines.push(`Wick reader: tool calls ${JSON.stringify(tools)} over ${reads.length} questions; mean turns ${(reads.reduce((s, r) => s + (r.turns || 0), 0) / Math.max(1, reads.length)).toFixed(1)}.`);
  }
  fs.writeFileSync(path.join(RUN_DIR, 'report.md'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    if (has('--build')) build();
    else if (has('--write-notes')) await writeNotes();
    else if (has('--write-wick')) await writeWick();
    else if (has('--read')) await read();
    else if (has('--judge')) await judge();
    else if (has('--score')) score();
    else if (has('--dry')) {
      const it = items()[0];
      const q = lme().get(it.qid);
      const dir = path.join(RUN_DIR, 'dry-memory');
      fs.rmSync(dir, { recursive: true, force: true });
      seedMemory(dir);
      const p = writerPrompt(sessionText(q, 0), q.haystack_dates[0], dir);
      console.log(p.slice(0, 1500), '\n...\n', p.slice(-1200));
      console.log('\nwriter prompt chars', p.length, '| loaded file chars', loaded().length, '| sessions', q.haystack_sessions.length);
      console.log('full-history prompt chars', plainReaderPrompt('full', it).length);
      fs.rmSync(dir, { recursive: true, force: true });
    } else console.log('usage: --build | --write-notes | --write-wick | --read | --judge | --score | --dry   (see the header of this file)');
  } catch (e) {
    console.error(e.message);
    process.exitCode = 2;
  }
}
