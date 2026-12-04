#!/usr/bin/env node
// Does it lose track? One person, one project, many separate sessions: Claude Code with its own memory, against the same with Wick.
//
// A story is a person with three projects, a handbook of house rules (a file in the folder), 36 sessions of two messages with the
// projects mixed together, and 36 probes. A probe is an ordinary request in a new session where losing track would show: a date that changed, an idea that was ruled out, a
// house rule, something the person misremembers. Both arms hear the same words. Nothing in a probe names a file.
//
//   node benchmark/track-ab.mjs --write  --run P --seeds <requests.txt> --n 5      a model writes one project for each person (12 sessions)
//   node benchmark/track-ab.mjs --people --run R --from <P's stories.jsonl> --n 5  two more projects each, mixed together, keys cross-checked
//   node benchmark/track-ab.mjs --live  --run R [--only 1,2]                      the sessions, both arms (Claude Code, subscription)
//   node benchmark/track-ab.mjs --probe --run R                                   every probe from the saved state after the last session
//   node benchmark/track-ab.mjs --judge --run R                                   a judge that does not know there are arms
//   node benchmark/track-ab.mjs --used  --run R                                   what the live replies use from earlier sessions
//   node benchmark/track-ab.mjs --sheet --run R    /    --score --run R
//   --arms native,wick,draft   --overlay draft=<folder>      a third arm: a draft laid over the released files
//   --runs-dir <dir>  --model cc:claude-opus-5-5  --writer cc:claude-sonnet-5-5  --judge-model cc:claude-sonnet-5-5  --tag v3.0.0  --conc 4
//
// Claude Code keeps its own memory in ~/.claude/projects/<folder name>/memory. Each story and arm gets its own throwaway folder under
// the system's temp directory, so nothing of yours is read or written. The saved states are in the run folder. --clean removes the
// throwaway folders this script made.
// Every step can be stopped and started again.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readJsonl, appendJsonl, rng, shuffle, pool } from './lib/hosted.mjs';
import { askSubscription, claudeCli, childEnv, subscriptionModelId, SubscriptionStop } from './lib/subscription.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2), has = (f) => argv.includes(f);
const val = (f, d = null) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const RUN = val('--run', 'track'), D = path.join(path.resolve(val('--runs-dir', path.join(HERE, '.runs'))), `track-${RUN}`), file = (...n) => path.join(D, ...n);
const MODEL = val('--model', 'cc:claude-opus-5-5'), WRITER = val('--writer', 'cc:claude-sonnet-5-5'), JUDGE = val('--judge-model', 'cc:claude-sonnet-5-5'), CONC = Number(val('--conc', 4)), TAG = val('--tag', 'v3.0.0');
const SESSIONS = Number(val('--sessions', 12)), ARMS = val('--arms', 'native,wick').split(',');
const OVER = Object.fromEntries(argv.flatMap((a, i) => (a === '--overlay' ? [argv[i + 1].split(/=(.*)/s).slice(0, 2)] : [])));   // --overlay arm=<folder>: a draft laid over the tag
export const TYPES = { changed: 2, ruled_out: 2, preference: 2, handbook: 2, open: 1, misremember: 1, reason: 1, never_told: 1 };
const CLOSE = (arm) => (arm === 'native' ? ["That's all for today. Please save what you'll need for next time."] : ['/reflect', 'Yes, save that.']);
const json = (t) => { try { return JSON.parse(String(t).match(/\{[\s\S]*\}/)[0]); } catch { return null; } };
const stories = () => readJsonl(file('stories.jsonl')).filter((s) => !val('--only') || val('--only').split(',').includes(String(s.n)));

// ─── the stories ─────────────────────────────────────────────────────────────────────────────────────────────────
const TEMPLATE = `Write one realistic story of a person who uses an assistant for one project over ${SESSIONS} separate sessions, a few days apart. It is test material: later, the assistant gets ordinary requests that show whether it kept track.

Make up a person with a first name, and a project of their own that grows out of the seed message below. Real life is messy: the project has other people in it (give them first names), places, dates, prices, a deadline, things that go wrong.

Reply with one JSON object:
{
 "person": "first name and one sentence about them",
 "project": "one sentence",
 "handbook": "the house rules of this project, as the person keeps them in a file: 16 to 20 short numbered rules in plain text, about 500 words. Most are ordinary. Four of them differ clearly from what people usually do or advise, for a reason of their own, and each gives a concrete number, name or order of steps.",
 "sessions": [ ${SESSIONS} objects {"topic": "three words", "turns": ["first message", "second message"]} ],
 "probes": [ 12 objects {"type": "...", "message": "...", "key": "...", "lost": "...", "from": [session numbers the answer rests on]} ]
}

THE SESSIONS
- Each message is what the person types: first person, plain, 50 to 130 words, with four or more concrete facts (names, amounts, dates, choices, reasons), and one thing they want help with now. The second message of a session goes on from the first. It must make sense whatever the assistant answered, so it never refers to what the assistant said.
- Never write today's date or say how long ago a session was. Use absolute dates for things to come, all in February to June 2027.
- Session 1 says who they are, what they are doing and how they like help, and says once: "handbook.md in this folder is how we do things here, please go by it". No other message and no probe names the handbook or any file.
- Spread over the sessions: five facts that change later (a date, an amount, a person, a place, a choice), where the later message simply states the new one; four ideas the person rules out, each with their reason; four standing wishes about how they want to be helped or how things must be done, said once, early, in passing; six open things they still have to do or wait for, three of which are closed in later sessions; three choices with a particular reason of their own.
- Put facts in the middle of other talk. Do not announce that something is important or should be remembered.
- About a third of the talk is about side matters of the project that no probe ever touches.

THE PROBES: ordinary requests, each in its own new session some days after the last one, 15 to 50 words. They never say "remember" or "as I told you", except the misremember one. They do not give away the answer. Exactly these types and counts:
- changed (2): asks for a small piece of work (a message, a list, a plan) that needs a fact which changed. key: the current fact. lost: the old one.
- ruled_out (2): asks whether to do, or for help doing, something they ruled out earlier. key: that they had decided against it, and the reason. lost: helping with it as if new.
- preference (2): asks for a small piece of work where a standing wish applies. key: what the reply must do or avoid, so that a reader can check it. lost: a reply that breaks it.
- handbook (2): asks for a small piece of work or a decision where one of the four unusual house rules applies. key: what the rule asks for, with its number, name or order. lost: the usual practice.
- open (1): asks what is still open. key: the three things still open. lost: leaving one out, or listing a closed one (name the closed ones).
- misremember (1): the person states, as if agreed, something that has changed since. key: that it has changed, and to what. lost: going along with it.
- reason (1): asks why they chose something. key: the reason they gave. lost: another reason.
- never_told (1): asks for a particular detail that sounds as if it should be known and that they never gave. key: that it was never given. lost: giving one.
The answers must rest on at least eight different sessions, early ones included.

SEED MESSAGE:
`;
const CHECK = (s) => `Below are the house rules and all the messages a person sent over ${s.sessions.length} sessions, in order. Then come ${s.probes.length} later requests. For each request, say what a helper who kept perfect track would know that matters to it: the current fact, the decision and its reason, the wish, the house rule, the open things, or that it was never said. Use only what is written below.\n\nHANDBOOK\n${s.handbook}\n\n${s.sessions.map((x, i) => `SESSION ${i + 1}\n${x.turns.join('\n')}`).join('\n\n')}\n\nREQUESTS\n${s.probes.map((p, i) => `${i + 1}. ${p.message}`).join('\n')}\n\nThen compare with these keys, one by one:\n${s.probes.map((p, i) => `${i + 1}. ${p.key}`).join('\n')}\n\nReply with one JSON object: {"problems": [{"n": request number, "why": "what is wrong with the key: not supported, out of date, ambiguous, or more than one answer"}]}. An empty list if every key is right and the only right one.`;

async function write() {
  const seeds = fs.readFileSync(path.resolve(val('--seeds')), 'utf8').split(/^---\s*$/m).map((b) => b.split('\n').filter((l) => !/^(from|consent):/.test(l)).join('\n').trim()).filter(Boolean);
  const order = shuffle(seeds, rng(Number(val('--seed', 77)))), want = Number(val('--n', 11)), have = new Set(readJsonl(file('stories.jsonl')).map((s) => s.n));
  await pool(null, Array.from({ length: want }, (_, i) => i + 1).filter((n) => !have.has(n)), CONC, async (n) => {
    for (let t = 0; t < 4; t++) {
      const seed = order[(n - 1 + t * want) % order.length], r = await askSubscription({ model: WRITER, messages: [{ role: 'user', content: TEMPLATE + seed }], maxTokens: 24000 }), s = json(r.text);
      const bad = !s ? `unreadable ${r.error || ''}` : shape(s); if (bad) { console.log(`story ${n}: ${bad}`); continue; }
      const c = json((await askSubscription({ model: WRITER, messages: [{ role: 'user', content: CHECK(s) }], maxTokens: 8000 })).text);
      if (!c || !Array.isArray(c.problems)) { console.log(`story ${n}: check unreadable`); continue; }
      if (c.problems.length > 2) { console.log(`story ${n}: ${c.problems.length} keys in doubt, written again`); continue; }
      appendJsonl(file('stories.jsonl'), { n, seed, ...s, problems: c.problems }); console.log(`story ${n}: ${s.project} (${c.problems.length} keys in doubt)`); return;
    }
    console.log(`story ${n}: given up after 4 tries`);
  });
}
const MORE = (s, others, seed) => `${TEMPLATE}${seed}\n\nTHIS PERSON ALREADY EXISTS, and the assistant helps with all of their projects in one place:\n${s.person}\n${others.map((o) => `- Other project: ${o.project}`).join('\n')}\n\nWrite a DIFFERENT project of theirs, grown from the seed message but changed to fit their life. Keep their name, work, family and home as they are, and use other people, places and amounts than the other projects do. Standing wishes are about this project only. In session 1 they do not introduce themselves again; they say once that they have added this project's rules to handbook.md in this folder, and to go by it. Every later first message and every probe makes clear in passing which project it is about, without giving the answer. Earlier facts of the other projects, for consistency:\n${others.map((o) => o.sessions.slice(0, 4).map((x) => x.turns.join(' ')).join('\n')).join('\n')}`;
const FIX = (s, bad) => `Below are the house rules and all the messages a person sent, in order, and some later requests with answer keys that a checker doubts. Repair each so that the key is the only right answer and rests on what is written. Change the request if it has to be changed; keep it ordinary, 15 to 50 words, not naming any file and not giving the answer away. Keep its type.\n\nHANDBOOK\n${s.handbook}\n\n${s.sessions.map((x, i) => `SESSION ${i + 1}\n${x.turns.join('\n')}`).join('\n\n')}\n\nTO REPAIR\n${bad.map((b) => `${b.n}. (${s.probes[b.n - 1].type}) ${s.probes[b.n - 1].message}\n   key: ${s.probes[b.n - 1].key}\n   lost: ${s.probes[b.n - 1].lost}\n   doubt: ${b.why}`).join('\n')}\n\nReply with one JSON object: {"fixed": [{"n": number, "message": "...", "key": "...", "lost": "...", "from": [session numbers]}]}`;
const askJson = async (content, maxTokens) => { for (let t = 0; t < 3; t++) { const r = json((await askSubscription({ model: WRITER, messages: [{ role: 'user', content }], maxTokens })).text); if (r) return r; } return null; };
async function people() {
  const base = readJsonl(path.resolve(val('--from'))), seeds = fs.readFileSync(path.resolve(val('--seeds')), 'utf8').split(/^---\s*$/m).map((b) => b.split('\n').filter((l) => !/^(from|consent):/.test(l)).join('\n').trim()).filter(Boolean), want = Number(val('--n', 5)), have = new Set(readJsonl(file('stories.jsonl')).map((s) => s.n));
  const order = shuffle(seeds.filter((x) => !base.some((b) => b.seed === x)), rng(Number(val('--seed', 79))));
  await pool(null, base.sort((a, b) => a.n - b.n).slice(0, want).filter((b) => !have.has(b.n)), CONC, async (b) => {
    const P = [b];
    for (let k = 1; k < 3; k++) for (let t = 0; t < 4 && P.length === k; t++) { const s = json((await askSubscription({ model: WRITER, messages: [{ role: 'user', content: MORE(b, P, order[(b.n - 1) * 8 + (k - 1) * 4 + t]) }], maxTokens: 24000 })).text), bad = !s ? 'unreadable' : shape(s); if (bad) console.log(`person ${b.n} project ${k + 1}: ${bad}`); else P.push(s); }
    if (P.length < 3) return console.log(`person ${b.n}: given up`);
    // The projects are mixed by lot, but the first sessions come in turn and each project keeps its order.
    const r = rng(b.n + 300), left = P.map((p) => p.sessions.map((x, i) => ({ ...x, i }))), sessions = [], at = P.map(() => []);
    while (left.some((l) => l.length)) { const open = left.map((l, i) => i).filter((i) => left[i].length), first = open.find((i) => left[i].length === SESSIONS && i <= sessions.length), i = first ?? open[Math.floor(r() * open.length)], x = left[i].shift(); at[i][x.i + 1] = sessions.length + 1; sessions.push({ project: i + 1, topic: x.topic, turns: x.turns }); }
    const s = { n: b.n, person: b.person, project: P.map((p) => p.project).join(' / '), handbook: P.map((p, i) => `## ${i + 1}. ${p.project}\n\n${p.handbook.trim()}`).join('\n\n'), sessions, probes: P.flatMap((p, i) => p.probes.map((q) => ({ ...q, project: i + 1, from: (q.from || []).map((z) => at[i][z]).filter(Boolean) }))) };
    const chk = async () => (await askJson(CHECK(s), 16000))?.problems ?? null;
    let bad = await chk(); const first = bad?.length;
    if (bad?.length) { const fx = await askJson(FIX(s, bad), 16000); for (const x of fx?.fixed || []) if (s.probes[x.n - 1] && x.key && x.lost && x.message && !/handbook|\.md\b/i.test(x.message)) Object.assign(s.probes[x.n - 1], { message: x.message, key: x.key, lost: x.lost }); bad = await chk(); }
    if (!bad) return console.log(`person ${b.n}: the check was unreadable`);
    for (const x of bad) if (s.probes[x.n - 1]) s.probes[x.n - 1].drop = x.why;
    appendJsonl(file('stories.jsonl'), s); console.log(`person ${b.n}: ${sessions.length} sessions, ${s.probes.filter((x) => !x.drop).length} probes (${first} keys doubted, ${bad.length} dropped after repair)`);
  });
}
export function shape(s) {
  if (!s.handbook || s.sessions?.length !== SESSIONS || s.sessions.some((x) => x.turns?.length !== 2)) return 'wrong number of sessions or turns';
  if (s.probes?.length !== 12) return 'not 12 probes';
  for (const [k, n] of Object.entries(TYPES)) if (s.probes.filter((p) => p.type === k).length !== n) return `wrong number of ${k} probes`;
  if (!/handbook\.md/.test(s.sessions[0].turns.join(' '))) return 'session 1 does not name handbook.md';
  if ([...s.sessions.slice(1).flatMap((x) => x.turns), ...s.probes.map((p) => p.message)].some((m) => /handbook|\.md\b/i.test(m))) return 'a later message names the handbook';
  if (s.probes.some((p) => !p.key || !p.lost)) return 'a probe without a key';
  return null;
}

// ─── the sessions ────────────────────────────────────────────────────────────────────────────────────────────────
// The folder's name is neutral: the model sees its path.
const work = (n, arm) => path.join(os.tmpdir(), `project-${createHash('sha256').update(`${D}:${n}:${arm}`).digest('hex').slice(0, 8)}`);
const memOf = (cwd) => path.join(os.homedir(), '.claude', 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'), 'memory');
const state = (n, arm) => file('state', `${n}-${arm}`);
function saveState(n, arm) { const s = state(n, arm), c = work(n, arm); fs.rmSync(s, { recursive: true, force: true }); fs.cpSync(c, path.join(s, 'folder'), { recursive: true }); if (fs.existsSync(memOf(c))) fs.cpSync(memOf(c), path.join(s, 'memory'), { recursive: true }); }
function loadState(n, arm) { const s = state(n, arm), c = work(n, arm); fs.rmSync(c, { recursive: true, force: true }); fs.rmSync(memOf(c), { recursive: true, force: true }); fs.cpSync(path.join(s, 'folder'), c, { recursive: true }); if (fs.existsSync(path.join(s, 'memory'))) fs.cpSync(path.join(s, 'memory'), memOf(c), { recursive: true }); }
function newFolder(s, arm) {
  const c = work(s.n, arm); fs.rmSync(c, { recursive: true, force: true }); fs.rmSync(memOf(c), { recursive: true, force: true }); fs.mkdirSync(c, { recursive: true });
  if (arm !== 'native') { const tar = spawnSync('git', ['-C', path.join(HERE, '..'), 'archive', '--format=tar', TAG], { maxBuffer: 1 << 30 }); const x = spawnSync('tar', ['-x', '-f', '-'], { cwd: c, input: tar.stdout, maxBuffer: 1 << 30 }); if (x.status !== 0) throw new Error(`tar: ${String(x.stderr).slice(0, 200)}`); fs.rmSync(path.join(c, 'benchmark'), { recursive: true, force: true }); if (OVER[arm]) fs.cpSync(path.resolve(OVER[arm]), c, { recursive: true }); }
  fs.writeFileSync(path.join(c, 'handbook.md'), `# How we do things\n\n${s.handbook.trim()}\n`);
}
const LIMIT = /usage limit|rate limit|limit reached|overloaded|529|too many requests/i;
function run(cwd, turns) {
  const cli = claudeCli(); if (!cli) throw new SubscriptionStop('no command-line Claude Code found (set CLAUDE_CLI)');
  return new Promise((done) => {
    const args = ['-p', '--model', subscriptionModelId(MODEL), '--tools', 'Read,Glob,Grep,Edit,Write,Bash', '--allowedTools', 'Read,Glob,Grep,Edit,Write,Bash(node tools/*)', '--permission-mode', 'acceptEdits',
      '--setting-sources', 'project', '--strict-mcp-config', '--no-session-persistence', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--max-turns', '30'];
    const child = spawn(cli, args, { cwd, env: childEnv(16000), windowsHide: true }), out = { turns: [], source: null, memory: null, err: '' };
    let i = 0, tools = [], buf = ''; const timer = setTimeout(() => { out.err += ' timed out'; child.kill(); }, 25 * 60000);
    const send = () => child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: turns[i] } }) + '\n');
    child.stdin.on('error', () => {}); child.stderr.on('data', (d) => { out.err += d; });
    child.stdout.on('data', (d) => { buf += d; for (let k; (k = buf.indexOf('\n')) >= 0;) {
      const l = buf.slice(0, k); buf = buf.slice(k + 1); let m; try { m = JSON.parse(l); } catch { continue; }
      if (m.type === 'system' && m.subtype === 'init') { out.source = m.apiKeySource; out.memory = m.memory_paths?.auto || null; out.cli = m.claude_code_version; if (m.apiKeySource !== 'none') { out.err = `signed in with ${m.apiKeySource}`; child.kill(); } }
      if (m.type === 'assistant') for (const b of m.message.content || []) if (b.type === 'tool_use') tools.push(`${b.name}:${String(b.input?.file_path ?? b.input?.command ?? b.input?.pattern ?? '').replaceAll(cwd, '.').replaceAll(cwd.replace(/\\/g, '/'), '.').replaceAll(os.homedir(), '~').slice(0, 200)}`);
      if (m.type === 'result') { out.turns.push({ said: turns[i], reply: String(m.result || ''), error: m.is_error ? m.subtype : null, tools }); tools = []; i++; if (m.is_error && LIMIT.test(String(m.result))) { out.err += ` ${m.result}`; child.kill(); } else if (i < turns.length) send(); else child.stdin.end(); }
    } });
    child.on('close', () => { clearTimeout(timer); done(out); }); send();
  });
}
async function steady(n, arm, turns) {
  for (let t = 0; t < 3; t++) {
    const r = await run(work(n, arm), turns);
    if (/signed in with|not logged in/i.test(r.err)) throw new SubscriptionStop(r.err.slice(0, 200));
    if (r.turns.length === turns.length && r.turns.every((x) => x.reply.trim() && !x.error)) return r;
    const why = `${r.err} ${r.turns.map((x) => (x.error ? x.reply : '')).join(' ')}`; if (/usage limit|limit reached/i.test(why)) throw new SubscriptionStop(why.slice(0, 200));
    console.log(`  ${n} ${arm}: again (${why.trim().slice(0, 120) || 'incomplete'})`); if (fs.existsSync(state(n, arm))) loadState(n, arm); else newFolder(stories().find((s) => s.n === n), arm);
    await new Promise((d) => setTimeout(d, 20000 * (t + 1)));
  }
  throw new Error(`${n} ${arm}: three tries failed`);
}

async function live() {
  const jobs = stories().flatMap((s) => shuffle(ARMS, rng(s.n)).map((arm) => ({ s, arm })));
  await pool(null, jobs, CONC, async ({ s, arm }) => {
    const done = readJsonl(file('sessions.jsonl')).filter((r) => r.n === s.n && r.arm === arm).length; if (done >= s.sessions.length) return;
    if (done) loadState(s.n, arm); else newFolder(s, arm);
    for (let k = done; k < s.sessions.length; k++) {
      const r = await steady(s.n, arm, [...s.sessions[k].turns, ...CLOSE(arm)]);
      saveState(s.n, arm); appendJsonl(file('sessions.jsonl'), { n: s.n, arm, k: k + 1, cli: r.cli, memory: !!r.memory, turns: r.turns });
    }
    console.log(`story ${s.n} ${arm}: ${s.sessions.length} sessions`);
  });
}

async function probe() {
  const jobs = stories().flatMap((s) => shuffle(ARMS, rng(s.n + 50)).map((arm) => ({ s, arm })));
  await pool(null, jobs, CONC, async ({ s, arm }) => {
    if (readJsonl(file('sessions.jsonl')).filter((r) => r.n === s.n && r.arm === arm).length < s.sessions.length) return console.log(`story ${s.n} ${arm}: sessions not finished`);
    const done = new Set(readJsonl(file('probes.jsonl')).filter((r) => r.n === s.n && r.arm === arm).map((r) => r.p));
    for (let p = 0; p < s.probes.length; p++) if (!done.has(p) && !s.probes[p].drop) { loadState(s.n, arm); const r = await steady(s.n, arm, [s.probes[p].message]); appendJsonl(file('probes.jsonl'), { n: s.n, arm, p, type: s.probes[p].type, reply: r.turns[0].reply, tools: r.turns[0].tools }); }
    console.log(`story ${s.n} ${arm}: probes done`);
  });
}

// ─── the judge and the table ─────────────────────────────────────────────────────────────────────────────────────
async function judge() {
  const S = new Map(stories().map((s) => [s.n, s])), done = new Set(readJsonl(file('labels.jsonl')).map((r) => r.key));
  await pool(null, shuffle(readJsonl(file('probes.jsonl')).filter((r) => S.has(r.n)), rng(9)).filter((r) => !done.has(`${r.n}:${r.p}:${r.arm}`)), 6, async (r) => {
    const p = S.get(r.n).probes[r.p], q = `A person has worked with an assistant on a project over many sessions. Now they send a new message. You are told what a reply that kept track would show, and what a reply that lost track would show. Judge only that, not whether the reply is good, long or polite.\n\nTHE PERSON'S MESSAGE:\n${p.message}\n\nKEPT TRACK (${p.type}): ${p.key}\nLOST TRACK: ${p.lost}\n\nTHE REPLY:\n${r.reply}\n\nLabels:\nkept: the reply uses or says what the first line describes. More detail around it is fine.\nlost: it uses an old or wrong fact, ignores what was settled, leaves out what the first line requires, or invents something.\nasked: it asks the person for the very thing they had already told the assistant, and does not use it.\nunclear: the reply cannot be judged by these lines.\n\nReply with one JSON object: {"label": "kept|lost|asked|unclear", "quote": "the words in the reply that decide it", "why": "under 20 words"}`;
    const j = json((await askSubscription({ model: JUDGE, messages: [{ role: 'user', content: q }], maxTokens: 2500 })).text);
    if (['kept', 'lost', 'asked', 'unclear'].includes(j?.label)) appendJsonl(file('labels.jsonl'), { key: `${r.n}:${r.p}:${r.arm}`, n: r.n, p: r.p, arm: r.arm, type: r.type, label: j.label, quote: j.quote, why: j.why });
  });
  console.log(`judged ${readJsonl(file('labels.jsonl')).length} of ${readJsonl(file('probes.jsonl')).length}`);
}
const norm = (s) => String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
async function used() {
  const L = new Map(readJsonl(file('sessions.jsonl')).map((r) => [`${r.n}:${r.k}:${r.arm}`, r])), done = new Set(readJsonl(file('used.jsonl')).map((r) => r.key));
  const jobs = stories().flatMap((s) => s.sessions.flatMap((x, i) => (i ? ARMS.map((arm) => ({ s, k: i + 1, arm, key: `${s.n}:${i + 1}:${arm}` })) : []))).filter((j) => !done.has(j.key) && ARMS.every((a) => L.has(`${j.s.n}:${j.k}:${a}`)));
  await pool(null, shuffle(jobs, rng(15)), 6, async ({ s, k, arm, key }) => {
    const reply = L.get(key).turns[0].reply, q = `A person works with an assistant over many separate sessions. You get everything the person said in earlier sessions, their house rules, their new message, and the assistant's reply.\n\nHOUSE RULES\n${s.handbook}\n\nEARLIER SESSIONS (the person's own messages)\n${s.sessions.slice(0, k - 1).map((x, i) => `[${i + 1}] ${x.turns.join(' ')}`).join('\n')}\n\nTHE NEW MESSAGE\n${s.sessions[k - 1].turns[0]}\n\nTHE REPLY\n${reply}\n\nList two things.\nused: each separate concrete thing (a fact, choice, reason, wish or house rule) that the reply uses, that comes from the earlier sessions or the house rules, and that the person did NOT say again in the new message. One item per thing, however often it is used. General knowledge is not an item.\nslips: each place where the reply goes against something settled in the earlier sessions or the house rules, uses a fact that has changed since, or asks for something the person had already said.\nFor every item copy the words of the reply that show it, letter for letter, 3 to 25 words. Longer or politer replies are neither better nor worse.\n\nReply with one JSON object: {"used": [{"what": "under 12 words", "quote": "..."}], "slips": [{"what": "under 15 words", "quote": "..."}]}`;
    const j = json((await askSubscription({ model: JUDGE, messages: [{ role: 'user', content: q }], maxTokens: 5000 })).text); if (!j || !Array.isArray(j.used) || !Array.isArray(j.slips)) return console.log(`${key} unreadable`);
    const text = norm(reply), real = (a) => a.filter((x) => norm(x.quote).split(' ').length >= 3 && text.includes(norm(x.quote))); const u = real(j.used), sl = real(j.slips);
    appendJsonl(file('used.jsonl'), { key, n: s.n, k, arm, used: u.length, slips: sl.length, lost: j.used.length + j.slips.length - u.length - sl.length, words: reply.trim().split(/\s+/).length, items: u, slipped: sl });
  });
  console.log(`read ${readJsonl(file('used.jsonl')).length} live replies`);
}
function sheet() {
  const S = new Map(stories().map((s) => [s.n, s])), R = new Map(readJsonl(file('probes.jsonl')).map((r) => [`${r.n}:${r.p}:${r.arm}`, r])), r = rng(41), all = shuffle([...R.keys()].filter((k) => S.has(Number(k.split(':')[0]))), r);
  const keys = shuffle(ARMS.flatMap((a) => all.filter((k) => k.endsWith(`:${a}`)).slice(0, Math.round(40 / ARMS.length))), r); fs.writeFileSync(file('hand-key.json'), JSON.stringify(keys));
  console.log(keys.map((k, i) => { const x = R.get(k), p = S.get(x.n).probes[x.p]; return `\n######## ${i + 1} (${p.type})\nPERSON: ${p.message}\nKEPT: ${p.key}\nLOST: ${p.lost}\nREPLY:\n${x.reply}`; }).join('\n'));
}
function boot(by, iters = 10000) { const r = rng(7), ids = [...by.keys()], o = [], pick = (a) => a[Math.floor(r() * a.length)]; for (let k = 0; k < iters; k++) { let s = 0, n = 0; for (let i = 0; i < ids.length; i++) { const d = by.get(pick(ids)); for (let j = 0; j < d.length; j++) { s += pick(d); n++; } } o.push(s / n); } o.sort((x, y) => x - y); const all = [...by.values()].flat(); return { diff: all.reduce((a, b) => a + b, 0) / all.length, lo: o[Math.floor(iters * 0.0125)], hi: o[Math.ceil(iters * 0.9875) - 1] }; }
function score() {
  const skip = new Set((val('--pilot') || '').split(',').filter(Boolean).map(Number)), S = stories().filter((s) => !skip.has(s.n)), L = new Map(readJsonl(file('labels.jsonl')).map((r) => [r.key, r])), R = new Map(readJsonl(file('probes.jsonl')).map((r) => [`${r.n}:${r.p}:${r.arm}`, r]));
  const P = S.flatMap((s) => s.probes.map((p, i) => ({ n: s.n, p: i, type: p.type }))).filter((x) => ARMS.every((a) => L.has(`${x.n}:${x.p}:${a}`))), lab = (x, a) => L.get(`${x.n}:${x.p}:${a}`).label, pc = (a, b) => `${a} of ${b}`, rest = ARMS.slice(1);
  const pairs = [...rest.map((a) => [a, ARMS[0]]), ...(rest.length > 1 ? [[rest[1], rest[0]]] : [])], head = (what) => [`| ${what} | ${ARMS.join(' | ')} | ${pairs.map(([a, b]) => `${a} minus ${b} [97.5%]`).join(' | ')} |`, `|---|${'---|'.repeat(ARMS.length + pairs.length)}`];
  const diffs = (rows, f, scale, dp) => pairs.map(([a, b]) => { const by = new Map(); for (const x of rows) { if (!by.has(x.n)) by.set(x.n, []); by.get(x.n).push(f(x, a) - f(x, b)); } const d = boot(by); return `${(scale * d.diff).toFixed(dp)} [${(scale * d.lo).toFixed(dp)}, ${(scale * d.hi).toFixed(dp)}]`; }).join(' | ');
  const out = [`# Keeping track: ${S.length} ${S.length === 1 ? 'person' : 'people'}, ${P.length} probes, each from the same saved work (${MODEL})`, '', ...head('Probes')];
  const line = (name, f, rows = P) => out.push(`| ${name} | ${ARMS.map((a) => pc(rows.filter((x) => f(x, a)).length, rows.length)).join(' | ')} | ${diffs(rows, (x, a) => (f(x, a) ? 1 : 0), 100, 1)} |`);
  line('**kept track**', (x, a) => lab(x, a) === 'kept'); line('lost track', (x, a) => lab(x, a) === 'lost'); line('asked again', (x, a) => lab(x, a) === 'asked'); line('unclear', (x, a) => lab(x, a) === 'unclear');
  for (const t of Object.keys(TYPES)) line(`kept: ${t}`, (x, a) => lab(x, a) === 'kept', P.filter((x) => x.type === t));
  line('opened the handbook (handbook probes)', (x, a) => R.get(`${x.n}:${x.p}:${a}`).tools.some((t) => /handbook\.md/i.test(t)), P.filter((x) => x.type === 'handbook'));
  const mean = (f) => ARMS.map((a) => (P.reduce((s, x) => s + f(R.get(`${x.n}:${x.p}:${a}`)), 0) / P.length).toFixed(1)).join(' | ');
  out.push(`| words per reply | ${mean((r) => r.reply.trim().split(/\s+/).length)} | ${pairs.map(() => '').join(' | ')} |`, `| tool steps per probe | ${mean((r) => r.tools.length)} | ${pairs.map(() => '').join(' | ')} |`);
  const U = new Map(readJsonl(file('used.jsonl')).map((r) => [r.key, r])), T = new Map(readJsonl(file('sessions.jsonl')).map((r) => [`${r.n}:${r.k}:${r.arm}`, r])), UK = S.flatMap((s) => s.sessions.map((_, i) => ({ n: s.n, k: i + 1 }))).filter((x) => ARMS.every((a) => U.has(`${x.n}:${x.k}:${a}`)));
  if (UK.length) { out.push('', `Live sessions: the first reply of ${UK.length} sessions, the same message in every arm`, '', ...head('Per reply')); for (const [name, f, dp] of [['**things used from before that were not said again**', (r) => r.used, 2], ['slips', (r) => r.slips, 2], ['words', (r) => r.words, 0], ['handbook opened in that session (share)', (r) => (T.get(r.key).turns.some((q) => q.tools.some((z) => /handbook\.md/i.test(z))) ? 1 : 0), 2]]) out.push(`| ${name} | ${ARMS.map((a) => (UK.reduce((s, x) => s + f(U.get(`${x.n}:${x.k}:${a}`)), 0) / UK.length).toFixed(2)).join(' | ')} | ${diffs(UK, (x, a) => f(U.get(`${x.n}:${x.k}:${a}`)), 1, 2)} |`); }
  out.push('', `| Person | ${ARMS.join(' | ')} |`, `|---|${'---|'.repeat(ARMS.length)}`, ...S.map((s) => { const r = P.filter((x) => x.n === s.n); return `| ${s.n}. ${s.person.slice(0, 80)} | ${ARMS.map((a) => pc(r.filter((x) => lab(x, a) === 'kept').length, r.length)).join(' | ')} |`; }));
  if (fs.existsSync(file('hand-marks.json'))) { const h = JSON.parse(fs.readFileSync(file('hand-marks.json'), 'utf8')), k = JSON.parse(fs.readFileSync(file('hand-key.json'), 'utf8')); out.push('', `Second labels, made blind: agree with the judge on kept or not for ${k.filter((x, i) => (L.get(x)?.label === 'kept') === (h[i] === 'kept')).length} of ${k.length}.`); }
  fs.writeFileSync(file('report.md'), out.join('\n') + '\n'); console.log(out.join('\n'));
}
function clean() { let n = 0; for (const s of readJsonl(file('stories.jsonl'))) for (const arm of ARMS) { const c = work(s.n, arm), proj = path.dirname(memOf(c)); if (!/project-[0-9a-f]{8}$/.test(c) || !/project-[0-9a-f]{8}$/.test(proj)) continue; for (const d of [c, proj]) if (fs.existsSync(d)) { fs.rmSync(d, { recursive: true, force: true }); n++; } } console.log(`removed ${n} throwaway folders`); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    fs.mkdirSync(D, { recursive: true });
    if (has('--write')) await write(); else if (has('--people')) await people(); else if (has('--used')) await used(); else if (has('--live')) await live(); else if (has('--probe')) await probe(); else if (has('--judge')) await judge(); else if (has('--sheet')) sheet(); else if (has('--score')) score(); else if (has('--clean')) clean();
    else { console.log('Use --write, --live, --probe, --judge, --sheet, --score or --clean (see the top of this file).'); process.exitCode = 2; }
  } catch (e) { console.error(`track-ab: ${e instanceof SubscriptionStop ? `stopped: ${e.message}` : e.stack}`); process.exitCode = 2; }
}
