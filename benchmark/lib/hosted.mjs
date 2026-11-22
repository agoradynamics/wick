// Hosted model calls with a hard spending cap, shared by the three measurement harnesses.
//
// Plain fetch, not the vendor's SDK, on purpose: this repo has no package.json and no dependencies.
// No sampling settings and no thinking settings are sent, so each model runs at its defaults. No fallback model is
// set either: a fallback would let a different model answer inside a measurement of this one.
//
// The cap is per run folder and covers every pass and every restart. Before a call (or a batch) is sent, its worst
// case is reserved: input priced at the dearer of the plain and cache-write rate, its size taken as the UTF-8 byte
// count of the text (a token covers at least one byte), and output priced at the full max_tokens. A call whose
// worst case could take the total past the cap is not sent. Spend is then recorded from each reply's own usage.

import fs from 'node:fs';
import path from 'node:path';

const MESSAGES_URL = 'https://api.anthropic.com/v1/messages';
const BATCHES_URL = 'https://api.anthropic.com/v1/messages/batches';
const API_VERSION = '2023-06-01';
const RETRIES = 5;
const CACHE_MIN_CHARS = 1500;
const OVERHEAD_TOKENS = 100;
const BATCH_DISCOUNT = 0.5;
const OLLAMA_PORT = 11434;

// USD per million tokens: plain input, 5-minute cache write, cache read, output. Read 2026-11-18 from the vendor's
// models overview and pricing notes. Claude Haiku 5.5's prices rise above 100K input tokens; the rate used there for
// cache writes and reads keeps the same ratios as below it (assumed, not read). A model not in this table is refused.
export const PRICE = {
  'claude-opus-5-5': { in: 4, write: 5, read: 0.20, out: 20 },
  'claude-sonnet-5-5': { in: 2, write: 2.5, read: 0.10, out: 10 },
  'claude-haiku-5-5': {
    in: 0.10, write: 0.125, read: 0.01, out: 0.50,
    long: { above: 100000, in: 0.50, write: 0.625, read: 0.05, out: 2.50 },
  },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function requirePrice(model) {
  if (!PRICE[model]) throw new Error(`no price on file for "${model}", so the cap cannot be kept; refusing to run`);
  return PRICE[model];
}

function tierFor(price, inputTokens) {
  return price.long && inputTokens > price.long.above ? price.long : price;
}

function bytesOf(params) {
  let n = 0;
  const add = (v) => { if (typeof v === 'string') n += Buffer.byteLength(v, 'utf8'); else if (v && typeof v === 'object') for (const x of Object.values(v)) add(x); };
  add(params.system);
  add(params.messages);
  add(params.tools);
  return n + OVERHEAD_TOKENS;
}

function worstCase(params, discount = 1) {
  const price = requirePrice(params.model);
  const inTok = bytesOf(params);
  const t = tierFor(price, inTok);
  return ((inTok * Math.max(t.in, t.write) + (params.max_tokens || 0) * t.out) / 1e6) * discount;
}

export function costOf(model, usage, discount = 1) {
  const price = requirePrice(model);
  const inTok = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0);
  const t = tierFor(price, inTok);
  return (((usage.input_tokens || 0) * t.in + (usage.cache_creation_input_tokens || 0) * t.write +
    (usage.cache_read_input_tokens || 0) * t.read + (usage.output_tokens || 0) * t.out) / 1e6) * discount;
}

// One spender per process. Several processes may share a run folder: each writes its own lane file
// (spend.json for the default lane, spend.<lane>.json otherwise) holding what it has spent and what it has reserved,
// and every reservation checks the cap against the sum over all lane files in the folder.
const LANE_FILE = /^spend(\.[A-Za-z0-9_.-]+)?\.json$/;

export function spentInFolder(runDir) {
  let usd = 0, reserved = 0;
  for (const f of fs.existsSync(runDir) ? fs.readdirSync(runDir) : []) {
    if (!LANE_FILE.test(f)) continue;
    try { const s = JSON.parse(fs.readFileSync(path.join(runDir, f), 'utf8')); usd += s.usd || 0; reserved += s.reserved || 0; } catch { /* a lane file mid-write is skipped once */ }
  }
  return { usd, reserved };
}

export function openSpender(runDir, cap, apiKey = process.env.ANTHROPIC_API_KEY, lane = 'main') {
  if (!Number.isFinite(cap) || cap <= 0) throw new Error('a spending cap above 0 is required for hosted calls');
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
  fs.mkdirSync(runDir, { recursive: true });
  const name = lane === 'main' ? 'spend.json' : `spend.${String(lane).replace(/[^A-Za-z0-9_.-]/g, '_')}.json`;
  const file = path.join(runDir, name);
  const spend = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { usd: 0, calls: 0, by_model: {} };
  spend.reserved = 0;
  const sp = { runDir, cap, apiKey, file, spend, reserved: 0, capHit: false };
  const save = () => { spend.reserved = sp.reserved; fs.writeFileSync(file, JSON.stringify(spend, null, 1)); };
  save();
  sp.record = (model, usd, label = 'sync') => {
    spend.usd += usd;
    spend.calls++;
    const m = (spend.by_model[model] ||= { usd: 0, calls: 0 });
    m.usd += usd;
    m.calls++;
    const l = ((spend.by_label ||= {})[label] ||= { usd: 0, calls: 0 });
    l.usd += usd;
    l.calls++;
    save();
  };
  sp.reserve = (usd) => {
    if (sp.capHit) return false;
    const all = spentInFolder(runDir);
    if (all.usd + all.reserved + usd > cap) { sp.capHit = true; return false; }
    sp.reserved += usd;
    save();
    return true;
  };
  sp.release = (usd) => { sp.reserved -= usd; save(); };
  sp.summary = () => { const all = spentInFolder(runDir); return `$${spend.usd.toFixed(4)} in this lane, $${all.usd.toFixed(4)} in the folder, of a $${cap} cap, ${spend.calls} calls here`; };
  return sp;
}

function headers(sp) {
  return { 'content-type': 'application/json', 'x-api-key': sp.apiKey, 'anthropic-version': API_VERSION };
}

function retryWait(res, attempt) {
  const ra = res?.headers?.get?.('retry-after');
  if (ra && Number.isFinite(Number(ra))) return Number(ra) * 1000;
  return Math.min(1000 * 2 ** attempt, 30000) + Math.floor(Math.random() * 300);
}

async function post(sp, url, body) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { method: 'POST', headers: headers(sp), body: JSON.stringify(body) });
    } catch (e) {
      if (attempt >= RETRIES) throw new Error(`no answer from the API (${e.cause?.code || e.message})`);
      await sleep(retryWait(null, attempt));
      continue;
    }
    if (res.ok) return res.json();
    const detail = (await res.text()).slice(0, 400);
    if (!(res.status === 429 || res.status >= 500) || attempt >= RETRIES) throw new Error(`API answered ${res.status}: ${detail}`);
    await sleep(retryWait(res, attempt));
  }
}

async function get(sp, url, asText = false) {
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { headers: headers(sp) });
    } catch (e) {
      if (attempt >= RETRIES) throw e;
      await sleep(retryWait(null, attempt));
      continue;
    }
    if (res.ok) return asText ? res.text() : res.json();
    if (!(res.status === 429 || res.status >= 500) || attempt >= RETRIES) throw new Error(`API answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    await sleep(retryWait(res, attempt));
  }
}

// Builds request params. A long system prompt is marked for the 5-minute cache.
export function params({ model, system, messages, maxTokens = 3000, tools }) {
  const p = { model, max_tokens: maxTokens, messages };
  if (system) {
    const block = { type: 'text', text: system };
    if (system.length > CACHE_MIN_CHARS) block.cache_control = { type: 'ephemeral' };
    p.system = [block];
  }
  if (tools) p.tools = tools;
  return p;
}

export const textOf = (message) => (message?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');

// One synchronous call. Returns null, and sends nothing, when the worst case could pass the cap.
export async function ask(sp, p, label = 'sync') {
  const reserve = worstCase(p);
  if (!sp.reserve(reserve)) return null;
  const t0 = Date.now();
  try {
    const message = await post(sp, MESSAGES_URL, p);
    const usd = costOf(p.model, message.usage || {});
    sp.record(p.model, usd, label);
    return { message, text: textOf(message), stop: message.stop_reason, usage: message.usage, usd, ms: Date.now() - t0 };
  } finally {
    sp.release(reserve);
  }
}

// Runs fn over items, width at a time; stops starting new work once the cap is hit or a call fails.
export async function pool(sp, items, width, fn) {
  let next = 0;
  let failure = null;
  const worker = async () => {
    while (next < items.length && !sp?.capHit && !failure) {
      const item = items[next++];
      try { await fn(item); } catch (e) { failure ||= e; }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, width) }, worker));
  if (failure) throw failure;
}

// A Message Batch at half price. requests: [{ custom_id, params }]. Returns Map custom_id -> { message } | { error }.
// The batch id is saved under label in batches.json in the run folder, so a restart re-attaches instead of paying twice.
// The worst case of the whole batch (at the batch discount) is reserved until its results are in.
export async function batch(sp, requests, label, { pollMs = 30000, log = console.error } = {}) {
  if (!requests.length) return new Map();
  const stateFile = path.join(sp.runDir, 'batches.json');
  const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : {};
  let entry = state[label];
  let reserve = 0;
  if (!entry) {
    reserve = requests.reduce((a, r) => a + worstCase(r.params, BATCH_DISCOUNT), 0);
    if (!sp.reserve(reserve)) { log(`  batch ${label}: worst case $${reserve.toFixed(2)} would pass the cap; not sent`); return null; }
    const created = await post(sp, BATCHES_URL, { requests });
    entry = state[label] = { id: created.id, n: requests.length, created: new Date().toISOString(), recorded: false };
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 1));
    log(`  batch ${label}: sent ${requests.length} requests as ${created.id} (worst case $${reserve.toFixed(2)})`);
  } else {
    log(`  batch ${label}: re-attaching to ${entry.id}`);
  }
  try {
    let info;
    for (;;) {
      info = await get(sp, `${BATCHES_URL}/${entry.id}`);
      if (info.processing_status === 'ended') break;
      const c = info.request_counts || {};
      log(`  batch ${label}: ${info.processing_status} (done ${(c.succeeded || 0) + (c.errored || 0)} of ${entry.n})`);
      await sleep(pollMs);
    }
    const body = await get(sp, info.results_url, true);
    const out = new Map();
    for (const line of body.split('\n')) {
      if (!line.trim()) continue;
      const row = JSON.parse(line);
      if (row.result?.type === 'succeeded') out.set(row.custom_id, { message: row.result.message });
      else out.set(row.custom_id, { error: row.result?.type + ': ' + JSON.stringify(row.result?.error || {}).slice(0, 200) });
    }
    if (!entry.recorded) {
      for (const [, v] of out) if (v.message) sp.record(v.message.model || requests[0].params.model, costOf(requests[0].params.model, v.message.usage || {}, BATCH_DISCOUNT), label.split(':')[0] + ':batch');
      entry.recorded = true;
      fs.writeFileSync(stateFile, JSON.stringify(state, null, 1));
    }
    return out;
  } finally {
    if (reserve) sp.release(reserve);
  }
}

// ─── local backend (Ollama) ───────────────────────────────────────────────────────────────────────────────────
export function ollamaHost() {
  const h = (process.env.OLLAMA_HOST || `127.0.0.1:${OLLAMA_PORT}`).replace(/\/+$/, '');
  return /^https?:\/\//.test(h) ? h : `http://${h}`;
}

export async function askLocal({ model, system, messages, numCtx = 16384, numPredict = 800, seed = 108 }) {
  const msgs = [];
  if (system) msgs.push({ role: 'system', content: system });
  for (const m of messages) {
    const text = typeof m.content === 'string' ? m.content : (m.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n\n');
    msgs.push({ role: m.role, content: text });
  }
  // Streamed, so the response headers arrive at once: Node's fetch gives up on a reply whose headers take more than
  // about five minutes, and a long local generation without streaming sends none until it is finished.
  const body = { model, messages: msgs, stream: true, think: false, keep_alive: '15m',
    options: { temperature: 0, seed, num_ctx: numCtx, num_predict: numPredict } };
  const post = () => fetch(`${ollamaHost()}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  for (let attempt = 0; ; attempt++) {
    try {
      let res = await post();
      if (res.status === 400) { delete body.think; res = await post(); }
      if (!res.ok) throw new Error(`ollama answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '', text = '', last = null;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line) continue;
          const chunk = JSON.parse(line);
          if (chunk.error) throw new Error(`ollama: ${chunk.error}`);
          text += chunk.message?.content ?? '';
          if (chunk.done) last = chunk;
        }
      }
      return { message: { role: 'assistant', content: [{ type: 'text', text }] }, text, stop: last?.done_reason,
        usage: { input_tokens: last?.prompt_eval_count, output_tokens: last?.eval_count }, usd: 0, ms: Math.round((last?.total_duration ?? 0) / 1e6) };
    } catch (e) {
      if (attempt >= 2) throw e;
      await sleep(5000 * (attempt + 1));
    }
  }
}

// Local runs only: "2-8" means wait while the machine's clock reads 02:00 to 07:59, so another job can have the GPU.
// Returns a function to await before each local call; with no spec it returns at once.
export function quietHours(spec) {
  if (!spec) return async () => {};
  const [from, to] = String(spec).split('-').map(Number);
  if (!Number.isInteger(from) || !Number.isInteger(to)) throw new Error(`--quiet-hours wants start-end hours, such as 2-8 (got ${spec})`);
  const inside = () => { const h = new Date().getHours(); return from < to ? h >= from && h < to : h >= from || h < to; };
  return async () => {
    if (!inside()) return;
    console.error(`quiet hours ${from}-${to}: waiting`);
    while (inside()) await sleep(60_000);
    console.error('quiet hours over: resuming');
  };
}

// ─── small shared helpers ─────────────────────────────────────────────────────────────────────────────────────
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function shuffle(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
}

export function appendJsonl(file, row) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, JSON.stringify(row) + '\n');
}

// Paired bootstrap of a mean difference: values are per-item numbers for arm a and arm b, same order.
export function pairedBootstrap(a, b, { iters = 2000, seed = 7 } = {}) {
  const n = Math.min(a.length, b.length);
  if (!n) return { diff: NaN, lo: NaN, hi: NaN, n: 0 };
  const d = Array.from({ length: n }, (_, i) => a[i] - b[i]);
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const rand = rng(seed);
  const boots = [];
  for (let k = 0; k < iters; k++) { let s = 0; for (let i = 0; i < n; i++) s += d[Math.floor(rand() * n)]; boots.push(s / n); }
  boots.sort((x, y) => x - y);
  return { diff: mean(d), lo: boots[Math.floor(iters * 0.025)], hi: boots[Math.floor(iters * 0.975)], n };
}

export const pct = (x) => (Number.isFinite(x) ? (100 * x).toFixed(1) : 'n/a');
