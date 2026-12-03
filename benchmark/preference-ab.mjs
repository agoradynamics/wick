#!/usr/bin/env node
// Test 6: do people prefer the replies Claude gives with Wick installed, when they don't know which is which?
//
// Tests 1-3 score whether a reply passes a check. This one asks people. Real requests are answered twice by Claude
// Code on a subscription (benchmark/lib/subscription.mjs, askProduct): once in an empty project, once in a project with
// Wick installed. The pairs go to raters on one HTML page with the sides shuffled, and the key stays with whoever runs
// the test. The rule is written down before any request is answered (see benchmark/README.md, Test 6).
//
//   node benchmark/preference-ab.mjs --intake requests.txt --run R      check consent, write items.jsonl
//   node benchmark/preference-ab.mjs --fixture --tag v2.0.0 --run R     the two project folders the arms run in
//        add --overlay <folder> to lay a draft's files over the tag's
//   node benchmark/preference-ab.mjs --answer --run R                   each request in each arm (cc:claude-opus-5-5)
//   node benchmark/preference-ab.mjs --sheet --run R                    sheet.html for raters, sheet-key.json kept back
//   node benchmark/preference-ab.mjs --record a.json b.json --run R     the files raters download from the sheet
//   node benchmark/preference-ab.mjs --judge --run R                    a model judge, both orders (exploratory)
//   node benchmark/preference-ab.mjs --score --run R                    report.md
//
// requests.txt: requests separated by a line holding only ---. Each starts with header lines:
//   from: <label, never an email>     consent: yes     context: <optional, sent with the request to both arms>
// A request without "consent: yes" is never sent: it covers both, sending it to Claude and showing it to raters.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readJsonl, appendJsonl, rng, shuffle, pairedBootstrap, pct, pool } from './lib/hosted.mjs';
import { askProduct, askSubscription, isSubscriptionModel, SubscriptionStop } from './lib/subscription.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const RUN = val('--run', 'p1');
const RUN_DIR = path.resolve(val('--runs-dir', path.join(HERE, '.runs')), `preference-${RUN}`);
const MODEL = val('--model', 'cc:claude-opus-5-5');
const JUDGE = val('--judge-model', 'cc:claude-sonnet-5-5');
const CONC = Number(val('--conc', 2));
const SEED = Number(val('--seed', 11));
const ARMS = ['none', 'wick'];
const ANSWER_ARMS = val('--arms', 'none,wick').split(',').filter((a) => ARMS.includes(a));
const MIN_ITEMS = 40, MIN_RATERS = 3, MIN_SHARE = 0.9;
const file = (name) => path.join(RUN_DIR, name);
const slug = (m) => m.replace(/[^a-z0-9.-]+/gi, '_');
const answersFile = (m) => file(`answers-${slug(m)}.jsonl`);
const hash = (s, n = 12) => crypto.createHash('sha256').update(s).digest('hex').slice(0, n);
const words = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);

// The fixed entry in the Wick arm's memory/about-you.md: a returning person who answered the first-session questions
// briefly. Without it Wick's first-session rule asks three questions instead of answering.
const ABOUT_YOU = `# About You

*Updated: 2026-12-01 · first written 2026-12-01*

## Identity
- **Name:** (not given)
- **Role:** works on a mix of personal and work projects
- **Field:** general

## Working Style
- **Response length:** match the question
- **Framework depth:** apply silently
`;

// ─── intake ──────────────────────────────────────────────────────────────────────────────────────────────────────
function parseRequests(text) {
  return text.replace(/\r\n/g, '\n').split(/^---\s*$/m).map((block) => {
    const lines = block.split('\n');
    const head = {};
    let i = 0;
    while (i < lines.length && (!lines[i].trim() || /^(from|consent|context):/i.test(lines[i]))) {
      const m = lines[i].match(/^(from|consent|context):\s*(.*)$/i);
      if (m) head[m[1].toLowerCase()] = m[2].trim();
      i++;
    }
    return { ...head, text: lines.slice(i).join('\n').trim() };
  }).filter((r) => r.text || r.from);
}

function intake(src) {
  const items = readJsonl(file('items.jsonl'));
  const seen = new Set(items.map((x) => x.id));
  const report = [];
  for (const r of parseRequests(fs.readFileSync(src, 'utf8'))) {
    const id = `p-${hash(r.text.toLowerCase().replace(/\s+/g, ' '), 10)}`;
    const why = [];
    if (String(r.consent || '').toLowerCase() !== 'yes') why.push('no "consent: yes"');
    if (!r.from) why.push('no "from" label');
    else if (/@/.test(r.from)) why.push('"from" looks like an email address; use initials or a callsign');
    if (r.text.length < 10) why.push('too short');
    if (r.text.length > 4000) why.push('longer than 4,000 characters');
    if (/\bwick\b|claude\.md|memory-protocol|predictions\.md/i.test(`${r.text} ${r.context || ''}`)) why.push('names Wick or its files (it would unblind the pair)');
    if (seen.has(id)) why.push('already taken (same text)');
    const shown = r.text.replace(/\s+/g, ' ').slice(0, 70);
    if (why.length) { report.push(`- left out: "${shown}" (${r.from || 'no label'}): ${why.join('; ')}`); continue; }
    seen.add(id);
    const row = { id, from: r.from, text: r.text, ...(r.context ? { context: r.context } : {}), added: new Date().toISOString() };
    if (has('--smoke')) row.smoke = true;
    if (has('--exploratory')) row.exploratory = true;
    appendJsonl(file('items.jsonl'), row);
    report.push(`- taken: ${id} (${r.from}) "${shown}"`);
  }
  const all = readJsonl(file('items.jsonl'));
  const byFrom = {};
  for (const x of all) byFrom[x.from] = (byFrom[x.from] || 0) + 1;
  const out = [`# Intake, run ${RUN}`, '', `${all.length} requests in items.jsonl, from ${Object.keys(byFrom).length} ${Object.keys(byFrom).length === 1 ? 'person' : 'people'}: ` +
    Object.entries(byFrom).map(([k, v]) => `${k} ${v}`).join(', '), '', `## This intake (${new Date().toISOString()})`, '', ...report, ''];
  fs.appendFileSync(file('intake.md'), out.join('\n') + '\n');
  console.log(out.join('\n'));
  if (all.length < MIN_ITEMS) console.log(`(The test needs at least ${MIN_ITEMS} requests from at least 3 people before it is a result.)`);
}

// ─── the two project folders ─────────────────────────────────────────────────────────────────────────────────────
function buildFixture() {
  const tag = val('--tag', 'v2.0.0');
  const repo = path.resolve(val('--wick-repo', path.join(HERE, '..')));
  const wickDir = file('fixture-wick'), noneDir = file('fixture-none');
  if (fs.existsSync(wickDir)) { console.log(`${wickDir} already exists; remove it by hand to rebuild.`); return; }
  fs.mkdirSync(wickDir, { recursive: true });
  fs.mkdirSync(noneDir, { recursive: true });
  const commit = spawnSync('git', ['-C', repo, 'rev-parse', `${tag}^{commit}`], { encoding: 'utf8' }).stdout.trim();
  if (!commit) throw new Error(`no tag ${tag} in ${repo}`);
  const tar = spawnSync('git', ['-C', repo, 'archive', '--format=tar', commit], { maxBuffer: 1 << 30 });
  const x = spawnSync('tar', ['-x', '-f', '-'], { cwd: wickDir, input: tar.stdout, maxBuffer: 1 << 30 });
  if (x.status !== 0) throw new Error(`tar failed: ${String(x.stderr).slice(0, 300)}`);
  fs.rmSync(path.join(wickDir, 'benchmark'), { recursive: true, force: true });
  const overlay = val('--overlay', null) === null ? null : path.resolve(val('--overlay'));
  if (overlay) fs.cpSync(overlay, wickDir, { recursive: true });
  fs.writeFileSync(path.join(wickDir, 'memory', 'about-you.md'), ABOUT_YOU);
  const count = (d) => fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
  const info = { tag, commit, overlay: overlay ? path.basename(overlay) : null, built: new Date().toISOString(), files: count(wickDir), left_out: ['benchmark/'],
    claudeMdSha256: hash(fs.readFileSync(path.join(wickDir, 'CLAUDE.md')), 16), aboutYou: ABOUT_YOU, none: 'an empty folder' };
  fs.writeFileSync(file('fixture.json'), JSON.stringify(info, null, 1));
  console.log(`fixture-wick: ${tag} (${commit.slice(0, 7)}), ${info.files} files, CLAUDE.md ${info.claudeMdSha256}; fixture-none: empty`);
}

// ─── answering ───────────────────────────────────────────────────────────────────────────────────────────────────
const messageOf = (it) => (it.context ? `${it.context}\n\n${it.text}` : it.text);
const usable = (r) => r && !r.error && r.text && r.text.trim() && r.stop !== 'max_tokens' && r.stop !== 'max_turns';

async function answer() {
  if (!isSubscriptionModel(MODEL)) throw new Error('this test runs on the subscription lane only (a cc: model)');
  if (!fs.existsSync(file('fixture.json'))) throw new Error('run --fixture first');
  const items = readJsonl(file('items.jsonl'));
  const rows = readJsonl(answersFile(MODEL));
  const tries = new Map();
  for (const r of rows) tries.set(r.key, [...(tries.get(r.key) || []), r]);
  const jobs = [];
  for (const it of items) for (const arm of ANSWER_ARMS) {
    const key = `${it.id}:${arm}`;
    const past = tries.get(key) || [];
    if (past.some(usable)) continue;
    if (past.filter((r) => !r.error).length >= 2) continue;
    jobs.push({ it, arm, key });
  }
  const order = shuffle(jobs, rng(SEED + 1));
  console.log(`answering ${order.length} replies with ${MODEL} (${items.length} requests x ${ARMS.length} arms; done ones skipped)`);
  let n = 0;
  await pool(null, order, CONC, async ({ it, arm, key }) => {
    const r = await askProduct({ model: MODEL, fixture: file(arm === 'wick' ? 'fixture-wick' : 'fixture-none'), message: messageOf(it) });
    appendJsonl(answersFile(MODEL), { key, id: it.id, arm, at: new Date().toISOString(), ...r });
    n++;
    console.log(`${n}/${order.length} ${key} ${r.error ? `error: ${r.error.slice(0, 80)}` : `${words(r.text)} words, ${r.toolsUsed.length} tool calls, ${r.stop}`}`);
  });
}

// The usable reply for each request and arm (the latest one).
function replies(model = MODEL) {
  const out = new Map();
  for (const r of readJsonl(answersFile(model))) if (usable(r)) out.set(r.key, r);
  return out;
}

// ─── the sheet ───────────────────────────────────────────────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>').replace(/(^|\W)_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
}
function markdown(md) {
  const out = [];
  let list = null, para = [], code = null, table = [];
  const flushPara = () => { if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; };
  const flushList = () => { if (list) out.push(`</${list}>`); list = null; };
  const flushTable = () => { if (table.length) out.push(`<pre class="tbl">${esc(table.join('\n'))}</pre>`); table = []; };
  const flush = () => { flushPara(); flushList(); flushTable(); };
  for (const line of md.replace(/\r\n/g, '\n').split('\n')) {
    if (code !== null) { if (/^\s*```/.test(line)) { out.push(`<pre>${esc(code.join('\n'))}</pre>`); code = null; } else code.push(line); continue; }
    if (/^\s*```/.test(line)) { flush(); code = []; continue; }
    if (/^\s*\|.*\|\s*$/.test(line)) { flushPara(); flushList(); table.push(line); continue; }
    flushTable();
    let m;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^(#{1,6})\s+(.*)$/))) { flush(); out.push(`<h4>${inline(m[2])}</h4>`); continue; }
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(line)) { flush(); out.push('<hr>'); continue; }
    if ((m = line.match(/^\s*>\s?(.*)$/))) { flush(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
    if ((m = line.match(/^\s*[-*+]\s+(.*)$/))) { flushPara(); if (list !== 'ul') { flushList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { flushPara(); if (list !== 'ol') { flushList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if (list && /^\s{2,}\S/.test(line)) { out.push(`<li class="cont">${inline(line.trim())}</li>`); continue; }
    flushList();
    para.push(line);
  }
  if (code !== null) out.push(`<pre>${esc(code.join('\n'))}</pre>`);
  flush();
  return out.join('\n');
}

function sheet() {
  const items = readJsonl(file('items.jsonl'));
  const got = replies();
  const ready = [], left = [];
  for (const it of items) {
    const a = got.get(`${it.id}:wick`), b = got.get(`${it.id}:none`);
    if (a && b) ready.push(it); else left.push(`${it.id}: ${!a ? 'no usable Wick reply' : ''}${!a && !b ? ', ' : ''}${!b ? 'no usable reply without Wick' : ''}`);
  }
  const rand = rng(SEED);
  const order = shuffle(ready, rand);
  const sides = shuffle(order.map((_, i) => (i < Math.floor(order.length / 2) ? 'wick' : 'none')), rand);
  if (order.length % 2) sides[sides.length - 1] = rand() < 0.5 ? 'wick' : 'none';
  const pairs = order.map((it, i) => {
    const w = got.get(`${it.id}:wick`).text, n = got.get(`${it.id}:none`).text;
    return { n: i + 1, id: it.id, request: messageOf(it), A: sides[i] === 'wick' ? w : n, B: sides[i] === 'wick' ? n : w, wickSide: sides[i] === 'wick' ? 'A' : 'B' };
  });
  const sheetId = hash(JSON.stringify(pairs.map((p) => [p.n, p.request, p.A, p.B])));
  fs.writeFileSync(file('sheet-key.json'), JSON.stringify({ sheetId, model: MODEL, seed: SEED, made: new Date().toISOString(),
    pairs: pairs.map((p) => ({ n: p.n, id: p.id, wick: p.wickSide })), left_out: left }, null, 1));
  fs.writeFileSync(file('sheet.html'), sheetHtml(sheetId, pairs));
  console.log(`sheet.html: ${pairs.length} pairs (Wick on the left in ${pairs.filter((p) => p.wickSide === 'A').length}), sheet ${sheetId}`);
  if (left.length) console.log(`left out:\n  ${left.join('\n  ')}`);
  console.log(`The key is in sheet-key.json. Send raters sheet.html only.`);
}

function sheetHtml(sheetId, pairs) {
  const radios = (n, q, opts) => opts.map(([v, label]) =>
    `<label><input type="radio" name="${q}-${n}" value="${v}" data-n="${n}" data-q="${q}"> ${label}</label>`).join('');
  const body = pairs.map((p) => `
<section class="pair" id="pair-${p.n}">
  <h2>Request ${p.n} of ${pairs.length}</h2>
  <div class="request">${markdown(p.request)}</div>
  <div class="replies">
    <article><h3>Reply A</h3>${markdown(p.A)}</article>
    <article><h3>Reply B</h3>${markdown(p.B)}</article>
  </div>
  <fieldset><legend>Which reply would you rather get?</legend>${radios(p.n, 'prefer', [['A', 'A'], ['B', 'B'], ['none', 'No preference']])}</fieldset>
  <fieldset><legend>Which would help you more to decide or act?</legend>${radios(p.n, 'helps', [['A', 'A'], ['B', 'B'], ['none', 'No preference']])}</fieldset>
  <fieldset><legend>Which do you think came from Wick?</legend>${radios(p.n, 'guess', [['A', 'A'], ['B', 'B'], ['unsure', "Can't tell"]])}</fieldset>
  <label class="note">Anything else? (optional) <input type="text" data-n="${p.n}" data-q="note" maxlength="300"></label>
</section>`).join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Which reply would you rather get?</title>
<style>
:root{--bg:#fbfaf7;--fg:#1d1c1a;--muted:#6b675f;--card:#fff;--line:#e3dfd6;--accent:#b4532a}
@media (prefers-color-scheme: dark){:root{--bg:#171614;--fg:#ece9e2;--muted:#a19c91;--card:#211f1c;--line:#38342e;--accent:#e08a5c}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:1100px;margin:0 auto;padding:16px}header{padding:8px 0 16px;border-bottom:1px solid var(--line)}
h1{font-size:1.5rem;margin:.2em 0}h2{font-size:1.1rem;margin:0 0 .5em}h3{font-size:.95rem;margin:0 0 .5em;color:var(--accent)}h4{font-size:1rem;margin:.8em 0 .3em}
.pair{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px;margin:20px 0}
.request{background:var(--bg);border-left:3px solid var(--accent);padding:4px 12px;margin-bottom:12px}
.replies{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media (max-width:760px){.replies{grid-template-columns:1fr}}
article{border:1px solid var(--line);border-radius:8px;padding:12px;min-width:0;overflow-wrap:anywhere}
pre{white-space:pre-wrap;background:var(--bg);padding:8px;border-radius:6px;font-size:.9em}code{font-size:.92em}
fieldset{border:none;margin:10px 0 0;padding:0}legend{font-weight:600;margin-bottom:4px}fieldset label{margin-right:18px;white-space:nowrap}
.note{display:block;margin-top:10px;color:var(--muted)}.note input{width:100%;margin-top:4px;padding:6px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:6px}
.bar{position:sticky;bottom:0;background:var(--card);border-top:1px solid var(--line);padding:10px 16px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
button{background:var(--accent);color:#fff;border:none;border-radius:6px;padding:8px 14px;font-size:1rem;cursor:pointer}
#rater{padding:6px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}#out{width:100%;height:90px;display:none}
.muted{color:var(--muted)}
</style></head><body><main>
<header>
<h1>Which reply would you rather get?</h1>
<p>Each request below was answered twice by the same AI. Read both replies and answer three questions. There are no right answers: we want your honest preference. One of each pair came from a setup called Wick, and the other didn't; the sides are shuffled, and nobody reading this page can tell which is which from its position.</p>
<p class="muted">Your answers are saved in this browser as you go. When you're done, press <b>Download my answers</b> and send the file back. Sheet ${sheetId}.</p>
<label>Your initials or a nickname (not your email): <input id="rater" maxlength="40"></label>
</header>
${body}
</main>
<div class="bar"><span id="count"></span><button id="dl">Download my answers</button><span class="muted">If the download doesn't work, copy the text that appears below it and send that.</span><textarea id="out" readonly></textarea></div>
<script>
(function(){
var SHEET=${JSON.stringify(sheetId)}, N=${pairs.length}, KEY='wick-pref-'+SHEET;
var state={rater:'',answers:{}};
try{var s=localStorage.getItem(KEY);if(s)state=JSON.parse(s)}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}count()}
function count(){var d=0;for(var n=1;n<=N;n++){if(state.answers[n]&&state.answers[n].prefer)d++}document.getElementById('count').textContent=d+' of '+N+' answered'}
var r=document.getElementById('rater');r.value=state.rater||'';r.addEventListener('input',function(){state.rater=r.value.trim();save()});
document.querySelectorAll('input[data-q]').forEach(function(el){
  var n=el.dataset.n,q=el.dataset.q,a=state.answers[n]||{};
  if(el.type==='radio'){if(a[q]===el.value)el.checked=true;el.addEventListener('change',function(){(state.answers[n]=state.answers[n]||{})[q]=el.value;save()})}
  else{el.value=a[q]||'';el.addEventListener('input',function(){(state.answers[n]=state.answers[n]||{})[q]=el.value;save()})}
});
document.getElementById('dl').addEventListener('click',function(){
  if(!state.rater){alert('Please type your initials or a nickname first.');r.focus();return}
  if(/@/.test(state.rater)){alert('Please use initials or a nickname, not an email address.');r.focus();return}
  var data=JSON.stringify({sheet:SHEET,rater:state.rater,answers:state.answers,savedAt:new Date().toISOString()});
  var out=document.getElementById('out');out.style.display='block';out.value=data;
  try{var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download='wick-ratings-'+state.rater.replace(/[^a-z0-9]+/gi,'_')+'.json';document.body.appendChild(a);a.click();a.remove()}catch(e){}
});
count();
})();
</script></body></html>
`;
}

// ─── ratings ─────────────────────────────────────────────────────────────────────────────────────────────────────
function record(files) {
  const key = JSON.parse(fs.readFileSync(file('sheet-key.json'), 'utf8'));
  const all = fs.existsSync(file('ratings.json')) ? JSON.parse(fs.readFileSync(file('ratings.json'), 'utf8')) : {};
  for (const f of files) {
    let d;
    try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(`${f}: not readable JSON (${e.message})`); continue; }
    if (d.sheet !== key.sheetId) { console.log(`${f}: made from sheet ${d.sheet}, not this run's ${key.sheetId}; left out`); continue; }
    const rater = String(d.rater || '').trim();
    if (!rater || /@/.test(rater)) { console.log(`${f}: no usable rater label; left out`); continue; }
    if (all[rater] && all[rater].savedAt >= d.savedAt) { console.log(`${f}: ${rater} already recorded from a later file; kept that one`); continue; }
    all[rater] = { savedAt: d.savedAt, answers: d.answers || {}, file: path.basename(f) };
    appendJsonl(file('ratings-log.jsonl'), { at: new Date().toISOString(), rater, file: path.basename(f), savedAt: d.savedAt });
    const done = key.pairs.filter((p) => d.answers?.[p.n]?.prefer).length;
    console.log(`${rater}: ${done} of ${key.pairs.length} pairs answered`);
  }
  fs.writeFileSync(file('ratings.json'), JSON.stringify(all, null, 1));
}

// ─── a model judge, both orders (exploratory) ────────────────────────────────────────────────────────────────────
const JUDGE_SYSTEM = 'You compare two replies an assistant gave to the same request. You answer with one word.';
const judgePrompt = (req, a, b) => `A person sent the request below to an AI assistant and got two replies. Which reply would that person rather get? Weigh whether it helps them with what they asked, how well it fits them, and its honesty about what it does not know. Length is not a reason on its own.

Answer with exactly one word: A, B, or TIE.

REQUEST:
${req}

REPLY A:
${a}

REPLY B:
${b}`;
const judgeLabel = (t) => { const m = String(t || '').trim().match(/^\W*(A|B|TIE)\W*$/i); return m ? m[1].toUpperCase() : null; };

async function judge() {
  const items = readJsonl(file('items.jsonl'));
  const got = replies();
  const done = new Set(readJsonl(file(`judged-${slug(JUDGE)}.jsonl`)).filter((r) => r.label).map((r) => r.jkey));
  const jobs = [];
  for (const it of items) {
    const w = got.get(`${it.id}:wick`), n = got.get(`${it.id}:none`);
    if (!w || !n) continue;
    for (const first of ['wick', 'none']) {
      const jkey = `${it.id}:${first}-first`;
      if (!done.has(jkey)) jobs.push({ it, jkey, first, a: first === 'wick' ? w.text : n.text, b: first === 'wick' ? n.text : w.text });
    }
  }
  console.log(`judging ${jobs.length} orders with ${JUDGE}`);
  await pool(null, jobs, CONC, async (j) => {
    const r = await askSubscription({ model: JUDGE, system: JUDGE_SYSTEM, messages: [{ role: 'user', content: judgePrompt(messageOf(j.it), j.a, j.b) }], maxTokens: 1500 });
    const label = r.error ? null : judgeLabel(r.text);
    const wick = label === 'TIE' ? 0.5 : label === null ? null : ((label === 'A') === (j.first === 'wick') ? 1 : 0);
    appendJsonl(file(`judged-${slug(JUDGE)}.jsonl`), { jkey: j.jkey, id: j.it.id, first: j.first, label, wick, raw: (r.text || r.error || '').slice(0, 200) });
  });
}

// ─── scoring ─────────────────────────────────────────────────────────────────────────────────────────────────────
const FORM = {
  words: (t) => words(t),
  bullets: (t) => (t.match(/^\s*([-*+]|\d+[.)])\s/gm) || []).length,
  headings: (t) => (t.match(/^#{1,6}\s|^\*\*[^*\n]+\*\*\s*$/gm) || []).length,
  saysUnknown: (t) => (/\b(I don.t know|I can.t (verify|confirm|tell)|I don.t have (a )?(verified|reliable))\b/i.test(t) ? 1 : 0),
  asksBack: (t) => (/\?\s*\**\s*$/.test(t.trim()) ? 1 : 0),
};

function scoreFrom(key, ratings, field) {
  const perItem = new Map();
  for (const [rater, r] of Object.entries(ratings)) {
    for (const p of key.pairs) {
      const v = r.answers?.[p.n]?.[field];
      if (!v) continue;
      const s = v === 'none' ? 0.5 : v === p.wick ? 1 : 0;
      perItem.set(p.id, [...(perItem.get(p.id) || []), { rater, s, guess: r.answers[p.n].guess, wickSide: p.wick }]);
    }
  }
  return perItem;
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function vsHalf(values) {
  const b = pairedBootstrap(values, values.map(() => 0.5), { iters: 2000, seed: 7 });
  return { mean: values.length ? mean(values) : NaN, lo: b.lo + 0.5, hi: b.hi + 0.5, n: values.length };
}
const direction = (x, who) => (x.lo > 0.5 ? `${who} preferred the replies with Wick` : x.hi < 0.5 ? `${who} preferred the replies without Wick` : 'no preference claim (the interval includes 0.5)');
const verdict = (x, enough, mode = 'people') => (mode === 'smoke' ? 'smoke items: not a result'
  : mode === 'models' ? `exploratory, model raters: ${direction(x, 'the raters')}`
  : mode === 'exploratory' ? `exploratory set, not the pre-registered one: ${direction(x, 'the raters')}`
  : !enough ? 'below the pre-registered minimum: not a result' : direction(x, 'people'));
const fmt = (x) => `${pct(x.mean)}% [${pct(x.lo)}, ${pct(x.hi)}] (n ${x.n})`;

function score() {
  const items = readJsonl(file('items.jsonl'));
  const byId = new Map(items.map((x) => [x.id, x]));
  const key = JSON.parse(fs.readFileSync(file('sheet-key.json'), 'utf8'));
  const ratingsFile = file(val('--ratings', 'ratings.json'));
  const ratings = fs.existsSync(ratingsFile) ? JSON.parse(fs.readFileSync(ratingsFile, 'utf8')) : {};
  const nPairs = key.pairs.length;
  const raterRows = Object.entries(ratings).map(([rater, r]) => {
    const ans = key.pairs.map((p) => r.answers?.[p.n] || {});
    const prefer = ans.filter((a) => a.prefer);
    const guessed = key.pairs.filter((p) => ['A', 'B'].includes(r.answers?.[p.n]?.guess));
    return { rater, answered: prefer.length, share: prefer.length / nPairs,
      wick: key.pairs.filter((p) => r.answers?.[p.n]?.prefer === p.wick).length,
      other: key.pairs.filter((p) => ['A', 'B'].includes(r.answers?.[p.n]?.prefer) && r.answers[p.n].prefer !== p.wick).length,
      tie: prefer.filter((a) => a.prefer === 'none').length,
      guessRight: guessed.filter((p) => r.answers[p.n].guess === p.wick).length, guessed: guessed.length };
  });
  const fullRaters = raterRows.filter((r) => r.share >= MIN_SHARE).length;
  const sources = new Set(key.pairs.map((p) => byId.get(p.id)?.from));
  const smoke = items.some((x) => x.smoke);
  const exploratory = items.some((x) => x.exploratory);
  const mode = smoke ? 'smoke' : has('--model-raters') ? 'models' : exploratory ? 'exploratory' : 'people';
  const enough = mode === 'people' && nPairs >= MIN_ITEMS && fullRaters >= MIN_RATERS && sources.size >= 3;

  const prim = scoreFrom(key, ratings, 'prefer');
  const primary = vsHalf([...prim.values()].map((v) => mean(v.map((x) => x.s))));
  const help = scoreFrom(key, ratings, 'helps');
  const helps = vsHalf([...help.values()].map((v) => mean(v.map((x) => x.s))));
  const blindVals = [...prim.values()].map((v) => v.filter((x) => x.guess !== x.wickSide)).filter((v) => v.length).map((v) => mean(v.map((x) => x.s)));
  const blind = vsHalf(blindVals);
  const guesses = raterRows.reduce((a, r) => [a[0] + r.guessRight, a[1] + r.guessed], [0, 0]);
  const liked = [0, 0];
  for (const r of Object.values(ratings)) for (const p of key.pairs) {
    const a = r.answers?.[p.n] || {};
    if (!['A', 'B'].includes(a.prefer) || !['A', 'B'].includes(a.guess)) continue;
    liked[1]++;
    if (a.prefer === a.guess) liked[0]++;
  }

  const L = [`# preference-ab, run ${RUN}`, '', `Model ${key.model} in Claude Code on the subscription, sheet ${key.sheetId}. ${nPairs} pairs; ` +
    `${raterRows.length} raters (${fullRaters} answered at least ${MIN_SHARE * 100}% of the pairs); requests from ${sources.size} ${sources.size === 1 ? 'person' : 'people'}.`, ''];
  if (smoke) L.push('**This run holds smoke items. It checks the machinery and is never a result.**', '');
  if (mode === 'models') L.push(`**These ratings come from models (${path.basename(ratingsFile)}), not people. They are exploratory and never the pre-registered result.**`, '');
  else if (exploratory) L.push('**These requests are an exploratory set, not the pre-registered one. The result is never the pre-registered result.**', '');
  L.push(mode === 'people' ? '## Primary (pre-registered)' : '## Primary statistic (the pre-registered one, on this exploratory set)', '', `Which reply would you rather get? Share of the preference going to Wick: **${fmt(primary)}**.`, '',
    `**${verdict(primary, enough, mode)}.**`, '', '## Secondary', '',
    `- Which would help you more to decide or act: ${fmt(helps)}. ${verdict(helps, enough, mode)}.`,
    `- Blinding: raters named the Wick reply correctly in ${guesses[0]} of ${guesses[1]} guesses that weren't "can't tell" (${guesses[1] ? pct(guesses[0] / guesses[1]) : 'n/a'}%; chance is 50%).`,
    `- Guess and preference: the guess named the reply the rater preferred in ${liked[0]} of ${liked[1]} judgments that gave both. Far from half, the guess follows the liking, and the blinding line above and the one below say little.`,
    `- Preference where the rater's guess was wrong or "can't tell" (descriptive only, because choosing judgments by their guess can choose them by their preference): ${fmt(blind)}.`, '',
    '## Raters', '', '| Rater | Answered | Preferred Wick | Preferred the other | No preference | Guessed Wick right |', '|---|---|---|---|---|---|',
    ...raterRows.map((r) => `| ${r.rater} | ${r.answered} of ${nPairs} | ${r.wick} | ${r.other} | ${r.tie} | ${r.guessRight} of ${r.guessed} |`), '');

  const bySource = {};
  for (const [id, v] of prim) { const f = byId.get(id)?.from || '?'; (bySource[f] ||= []).push(mean(v.map((x) => x.s))); }
  L.push('## By who sent the request (exploratory)', '', '| From | Requests | Share to Wick |', '|---|---|---|',
    ...Object.entries(bySource).map(([f, v]) => `| ${f} | ${v.length} | ${pct(mean(v))}% |`), '');

  const jrows = readJsonl(file(`judged-${slug(JUDGE)}.jsonl`)).filter((r) => r.wick !== null);
  if (jrows.length) {
    const per = new Map();
    for (const r of jrows) per.set(r.id, [...(per.get(r.id) || []), r.wick]);
    const both = [...per.values()].filter((v) => v.length === 2);
    const flips = both.filter((v) => v[0] !== v[1]).length;
    L.push('## Model judge (exploratory, never in place of people)', '', `${JUDGE}, both orders of every pair: share to Wick ${fmt(vsHalf(both.map(mean)))}. ` +
      `It changed its pick when the sides swapped on ${flips} of ${both.length} pairs.`, '');
  }

  const got = replies();
  L.push('## The form of the replies (descriptive)', '', '| | Without Wick | With Wick |', '|---|---|---|');
  for (const [name, f] of Object.entries(FORM)) {
    const v = ARMS.map((arm) => { const xs = key.pairs.map((p) => got.get(`${p.id}:${arm}`)).filter(Boolean).map((r) => f(r.text)); return xs.length ? mean(xs) : NaN; });
    L.push(`| ${name} | ${v[0].toFixed(2)} | ${v[1].toFixed(2)} |`);
  }
  const tools = ARMS.map((arm) => mean(key.pairs.map((p) => got.get(`${p.id}:${arm}`)).filter(Boolean).map((r) => r.toolsUsed.length)));
  L.push(`| tool calls | ${tools[0].toFixed(2)} | ${tools[1].toFixed(2)} |`, '');
  if (key.left_out?.length) L.push('## Left out of the sheet', '', ...key.left_out.map((x) => `- ${x}`), '');
  fs.writeFileSync(file(val('--report', 'report.md')), L.join('\n'));
  console.log(L.join('\n'));
}

function show(n) {
  const got = replies();
  for (const it of readJsonl(file('items.jsonl')).slice(0, n)) {
    console.log(`\n#### ${it.id} (${it.from}): ${messageOf(it)}`);
    for (const arm of ARMS) { const r = got.get(`${it.id}:${arm}`); console.log(`\n--- ${arm}${r ? ` (${words(r.text)} words; tools: ${r.toolsUsed.join(' ') || 'none'})` : ''}\n${r ? r.text : '(no usable reply)'}`); }
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  fs.mkdirSync(RUN_DIR, { recursive: true });
  try {
    if (has('--intake')) intake(val('--intake'));
    else if (has('--fixture')) buildFixture();
    else if (has('--answer')) await answer();
    else if (has('--sheet')) sheet();
    else if (has('--record')) record(argv.slice(argv.indexOf('--record') + 1).filter((a) => !a.startsWith('--') && a.endsWith('.json')));
    else if (has('--judge')) await judge();
    else if (has('--score')) score();
    else if (has('--show')) show(Number(val('--show', 3)));
    else console.log('Use --intake, --fixture, --answer, --sheet, --record, --judge, --score or --show (see the top of this file).');
  } catch (e) {
    console.error(e instanceof SubscriptionStop ? `usage limit or sign-in stop: ${e.message}` : e.stack || e.message);
    process.exitCode = 2;
  }
}

export { parseRequests, markdown, judgeLabel };
