// Claude through Claude Code's print mode, on the signed-in subscription instead of API credit.
//
// A model name with the prefix "cc:" (cc:claude-haiku-5-5, cc:claude-opus-5-5) is sent here. Each call is one fresh
// Claude Code session that is never saved: no tools, no MCP servers, no settings, hooks or plugins from any settings
// file, an empty working folder (so no CLAUDE.md is read), and the arm's own system prompt in place of Claude Code's.
// Claude Code still adds some text of its own to every call (about 640-680 tokens when this lane was built, from its
// built-in plugins and bundled skills); it is the same in every arm, and it is why results from this lane are
// reported apart from API results.
//
// Money: none. Every ANTHROPIC_* and CLAUDE* variable of the calling process is dropped, so the session can only sign
// in with the subscription; the session's own report of how it signed in (apiKeySource) must read "none", and a call
// that reports anything else is stopped and the run refuses to go on. Calls count against the subscription's usage
// limits, the same limits as the person's own sessions. The CLI's cost figure is an API-price estimate; nothing is
// charged.
//
// askSubscription is one turn with no tools. askSubscriptionSession adds more turns (pushback) and MCP tools (the
// sessions reader). askProduct is different on purpose: it runs Claude Code as a person would, with its own system
// prompt, in a folder that holds an installed package (preference-ab.mjs).

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SUB_PREFIX = 'cc:';
export const isSubscriptionModel = (m) => typeof m === 'string' && m.startsWith(SUB_PREFIX);
export const subscriptionModelId = (m) => m.slice(SUB_PREFIX.length);

const ver = (v) => v.split('.').map(Number);
const newestFirst = (a, b) => { const x = ver(a), y = ver(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };

// The command-line Claude Code: CLAUDE_CLI if set, else the newest copy the desktop app keeps under %APPDATA%.
export function claudeCli() {
  if (process.env.CLAUDE_CLI && fs.existsSync(process.env.CLAUDE_CLI)) return process.env.CLAUDE_CLI;
  const base = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Claude', 'claude-code');
  try {
    for (const v of fs.readdirSync(base).filter((d) => /^\d+\.\d+\.\d+$/.test(d)).sort(newestFirst)) {
      for (const h of fs.readdirSync(path.join(base, v))) {
        const p = path.join(base, v, h, process.platform === 'win32' ? 'claude.exe' : 'claude');
        if (fs.existsSync(p)) return p;
      }
    }
  } catch { /* no copy kept by a desktop app */ }
  return null;
}

// The environment a child session gets: everything except the caller's Anthropic and Claude variables.
export function childEnv(maxTokens) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ANTHROPIC|CLAUDE)/i.test(k)));
  if (maxTokens) env.CLAUDE_CODE_MAX_OUTPUT_TOKENS = String(maxTokens);
  return env;
}

export class SubscriptionStop extends Error {}

const LIMIT_RE = /usage limit|rate limit|limit reached|too many requests|overloaded|529|429/i;
const SIGNIN_RE = /not logged in|please run \/login|invalid api key|authentication/i;
// The plan's own limit ("You've hit your 5-hour limit · resets 4:20am · out of usage credits", seen 2026-11-30) resets
// hours later, so no retry can outlast it: stop at once, before a pass writes a row of errors for every call left.
const PLAN_LIMIT_RE = /hit your .{0,40}limit|out of usage credits/i;

function runOnce(cli, args, input, cwd, env, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(cli, args, { cwd, env, windowsHide: true });
    let buf = '', err = '', init = null, result = null, last = null, stopped = null;
    const timer = setTimeout(() => { stopped = 'timeout'; child.kill(); }, timeoutMs);
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith('{')) continue;
        let e; try { e = JSON.parse(line); } catch { continue; }
        if (e.type === 'system' && e.subtype === 'init') {
          init = e;
          if (e.apiKeySource !== 'none') { stopped = `signed in with ${e.apiKeySource}, not the subscription`; child.kill(); }
        } else if (e.type === 'assistant') last = e.message;
        else if (e.type === 'result') result = e;
      }
    });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ init, result, last, err: String(e.message), stopped: stopped || 'spawn failed' }); });
    child.on('close', () => { clearTimeout(timer); resolve({ init, result, last, err, stopped }); });
    child.stdin.end(input);
  });
}

// One single-turn call. Returns { text, stop, usage, message, sub } like the API lane's ask(), or throws
// SubscriptionStop when the run must not go on (wrong sign-in, not signed in, a usage limit that outlasts the retries).
export async function askSubscription({ model, system, messages, maxTokens = 3000, effort = null, tools, timeoutMs = 10 * 60000, retries = 4 }) {
  if (tools) throw new SubscriptionStop('tools are not built in the subscription lane yet');
  if (!Array.isArray(messages) || messages.length !== 1 || messages[0].role !== 'user' || typeof messages[0].content !== 'string')
    throw new SubscriptionStop('the subscription lane takes one user message; a second turn is not built yet');
  const cli = claudeCli();
  if (!cli) throw new SubscriptionStop('no command-line Claude Code found (set CLAUDE_CLI)');
  const id = subscriptionModelId(model);
  for (let attempt = 0; ; attempt++) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'wick-sub-'));
    const sysFile = path.join(cwd, '..', `${path.basename(cwd)}-system.txt`);
    try {
      fs.writeFileSync(sysFile, system || '');
      const args = ['-p', '--model', id, '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence',
        '--system-prompt-file', sysFile, '--output-format', 'stream-json', '--verbose', ...(effort ? ['--effort', effort] : [])];
      const t0 = Date.now();
      const r = await runOnce(cli, args, messages[0].content, cwd, childEnv(maxTokens), timeoutMs);
      if (r.stopped && /signed in with/.test(r.stopped)) throw new SubscriptionStop(r.stopped);
      const res = r.result;
      const text = String(res?.result ?? '');
      if (res && !res.is_error && r.init?.apiKeySource === 'none') {
        const usage = res.usage || {};
        const stop = r.last?.stop_reason || res.stop_reason || (res.subtype === 'success' ? 'end_turn' : res.subtype);
        return {
          text, stop, usage, message: { content: r.last?.content || [{ type: 'text', text }] },
          sub: { apiKeySource: r.init.apiKeySource, model: r.init.model, cli: r.init.claude_code_version || null, ms: Date.now() - t0,
            priceEstimateUsd: res.total_cost_usd ?? null, maxOutputTokens: Object.values(res.modelUsage || {})[0]?.maxOutputTokens ?? null },
        };
      }
      const why = `${text} ${r.err} ${r.stopped || ''}`.trim();
      if (/exceeded the \d+ output token maximum/i.test(why)) {
        return { text: '', stop: 'max_tokens', usage: res?.usage || {}, message: { content: [] },
          sub: { apiKeySource: r.init?.apiKeySource ?? null, model: r.init?.model ?? null, cli: r.init?.claude_code_version || null, ms: Date.now() - t0, note: 'Claude Code returns no text when the output limit is passed' } };
      }
      if (SIGNIN_RE.test(why)) throw new SubscriptionStop(`Claude Code is not signed in: ${why.slice(0, 160)}`);
      if (PLAN_LIMIT_RE.test(why)) throw new SubscriptionStop(`usage limit: ${why.slice(0, 160)}`);
      if (attempt >= retries) {
        if (LIMIT_RE.test(why)) throw new SubscriptionStop(`usage limit: ${why.slice(0, 160)}`);
        return { error: why.slice(0, 300) || 'no reply' };
      }
      await new Promise((ok) => setTimeout(ok, (LIMIT_RE.test(why) ? 120000 : 15000) * (attempt + 1)));
    } finally {
      fs.rmSync(sysFile, { force: true });
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  }
}

// ─── more than one turn, or tools ─────────────────────────────────────────────────────────────────────────────
// One session that takes several user turns through --input-format stream-json: each next turn is written after the
// previous turn's result event, so every turn replies to the session's own earlier answers. Tool use (MCP only; no
// built-in tools) happens inside a turn, and the tools each turn used are collected from its assistant events.

function runTurns(cli, args, turns, cwd, env, timeoutMs) {
  return new Promise((resolve) => {
    const child = spawn(cli, args, { cwd, env, windowsHide: true });
    let buf = '', err = '', init = null, stopped = null, cur = { assistant: [] };
    const results = [];
    const send = (text) => child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: text } }) + '\n');
    const timer = setTimeout(() => { stopped = 'timeout'; child.kill(); }, timeoutMs);
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith('{')) continue;
        let e; try { e = JSON.parse(line); } catch { continue; }
        if (e.type === 'system' && e.subtype === 'init') {
          init = e;
          if (e.apiKeySource !== 'none') { stopped = `signed in with ${e.apiKeySource}, not the subscription`; child.kill(); }
        } else if (e.type === 'assistant') cur.assistant.push(e.message);
        else if (e.type === 'result') {
          results.push({ result: e, assistant: cur.assistant });
          cur = { assistant: [] };
          if (results.length < turns.length && !e.is_error) send(turns[results.length]);
          else child.stdin.end();
        }
      }
    });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ init, results, err: String(e.message), stopped: stopped || 'spawn failed' }); });
    child.on('close', () => { clearTimeout(timer); resolve({ init, results, err, stopped }); });
    send(turns[0]);
  });
}

// turns: user messages, in order. mcp: { name, command, args, env } for one stdio MCP server; allowTools: its tool
// names (without the mcp__<name>__ prefix); maxTurns: model turns allowed per user turn (tool loops).
// Returns { turns: [{ text, stop, usage, toolsUsed, numTurns }], sub } or { error }, or throws SubscriptionStop.
export async function askSubscriptionSession({ model, system, turns, maxTokens = 3000, effort = null, mcp = null, allowTools = [], maxTurns = null, timeoutMs = 20 * 60000, retries = 4 }) {
  if (!Array.isArray(turns) || !turns.length || turns.some((t) => typeof t !== 'string')) throw new SubscriptionStop('turns must be a list of strings');
  const cli = claudeCli();
  if (!cli) throw new SubscriptionStop('no command-line Claude Code found (set CLAUDE_CLI)');
  for (let attempt = 0; ; attempt++) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'wick-sub-'));
    const base = path.join(cwd, '..', path.basename(cwd));
    const sysFile = `${base}-system.txt`, mcpFile = `${base}-mcp.json`;
    try {
      fs.writeFileSync(sysFile, system || '');
      const args = ['-p', '--model', subscriptionModelId(model), '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence',
        '--system-prompt-file', sysFile, '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', ...(effort ? ['--effort', effort] : [])];
      if (mcp) {
        fs.writeFileSync(mcpFile, JSON.stringify({ mcpServers: { [mcp.name]: { command: mcp.command, args: mcp.args || [], env: mcp.env || {} } } }));
        args.push('--mcp-config', mcpFile, '--allowedTools', allowTools.map((t) => `mcp__${mcp.name}__${t}`).join(','));
      }
      if (maxTurns) args.push('--max-turns', String(maxTurns));
      const t0 = Date.now();
      const r = await runTurns(cli, args, turns, cwd, childEnv(maxTokens), timeoutMs);
      if (r.stopped && /signed in with/.test(r.stopped)) throw new SubscriptionStop(r.stopped);
      const ok = r.init?.apiKeySource === 'none' && r.results.length === turns.length && r.results.every((x) => !x.result.is_error || x.result.subtype === 'error_max_turns');
      if (ok) {
        const out = r.results.map(({ result, assistant }) => {
          const last = assistant[assistant.length - 1];
          const toolsUsed = assistant.flatMap((m) => (m.content || []).filter((b) => b.type === 'tool_use').map((b) => String(b.name).replace(/^mcp__[^_]+__/, '') + (b.input?.path ? `:${b.input.path}` : '')));
          return { text: String(result.result ?? ''), stop: result.subtype === 'error_max_turns' ? 'max_turns' : (last?.stop_reason || 'end_turn'), usage: result.usage || {}, toolsUsed, numTurns: result.num_turns ?? null };
        });
        return { turns: out, sub: { apiKeySource: r.init.apiKeySource, model: r.init.model, cli: r.init.claude_code_version || null, ms: Date.now() - t0, mcp: (r.init.mcp_servers || []).map((s) => `${s.name}:${s.status}`) } };
      }
      const why = `${r.results.map((x) => x.result.result).join(' ')} ${r.err} ${r.stopped || ''}`.trim();
      if (/exceeded the \d+ output token maximum/i.test(why)) return { error: `output limit: ${why.slice(0, 200)}`, limit: true };
      if (SIGNIN_RE.test(why)) throw new SubscriptionStop(`Claude Code is not signed in: ${why.slice(0, 160)}`);
      if (PLAN_LIMIT_RE.test(why)) throw new SubscriptionStop(`usage limit: ${why.slice(0, 160)}`);
      if (attempt >= retries) {
        if (LIMIT_RE.test(why)) throw new SubscriptionStop(`usage limit: ${why.slice(0, 160)}`);
        return { error: why.slice(0, 300) || 'no reply' };
      }
      await new Promise((done) => setTimeout(done, (LIMIT_RE.test(why) ? 120000 : 15000) * (attempt + 1)));
    } finally {
      fs.rmSync(sysFile, { force: true });
      fs.rmSync(mcpFile, { force: true });
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  }
}

// ─── the product as a person runs it ──────────────────────────────────────────────────────────────────────────
// One request to Claude Code with its own system prompt, in a fresh copy of `fixture` (a folder: an installed package,
// or an empty one). Only project settings load, so the folder's CLAUDE.md, .claude/commands and .claude/skills are read
// as they would be in a person's project, and nothing from the caller's own user settings (hooks, plugins they added,
// output style) is. Tools: read-only built-ins, so the session can open its memory folder but change nothing. The
// temporary folder's path and the home folder are taken out of the reply text, so neither the arm nor a user name shows.
export async function askProduct({ model, fixture = null, message, tools = ['Read', 'Glob', 'Grep'], maxTokens = 8000, maxTurns = 12, effort = null, timeoutMs = 20 * 60000, retries = 4 }) {
  if (typeof message !== 'string' || !message.trim()) throw new SubscriptionStop('askProduct takes one message');
  const cli = claudeCli();
  if (!cli) throw new SubscriptionStop('no command-line Claude Code found (set CLAUDE_CLI)');
  const list = tools.join(',');
  for (let attempt = 0; ; attempt++) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'wick-prod-'));
    try {
      if (fixture) fs.cpSync(fixture, cwd, { recursive: true });
      const args = ['-p', '--model', subscriptionModelId(model), '--tools', list, '--allowedTools', list, '--setting-sources', 'project',
        '--strict-mcp-config', '--no-session-persistence', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
        '--max-turns', String(maxTurns), ...(effort ? ['--effort', effort] : [])];
      const t0 = Date.now();
      const r = await runTurns(cli, args, [message], cwd, childEnv(maxTokens), timeoutMs);
      if (r.stopped && /signed in with/.test(r.stopped)) throw new SubscriptionStop(r.stopped);
      if (r.init && r.init.output_style && r.init.output_style !== 'default') throw new SubscriptionStop(`output style "${r.init.output_style}" loaded; the run needs the default`);
      if (r.init && (r.init.mcp_servers || []).length) throw new SubscriptionStop('an MCP server loaded; the run needs none');
      const x = r.results[0];
      if (r.init?.apiKeySource === 'none' && x && (!x.result.is_error || x.result.subtype === 'error_max_turns')) {
        const scrub = (s) => {
          let t = s;
          for (const p of [cwd, cwd.replace(/\\/g, '/')]) t = t.split(p + '\\').join('').split(p + '/').join('').split(p).join('.');
          for (const p of [os.homedir(), os.homedir().replace(/\\/g, '/')]) t = t.split(p).join('~');
          return t;
        };
        const last = x.assistant[x.assistant.length - 1];
        const toolsUsed = x.assistant.flatMap((m) => (m.content || []).filter((b) => b.type === 'tool_use')
          .map((b) => `${b.name}:${scrub(String(b.input?.file_path ?? b.input?.pattern ?? b.input?.path ?? ''))}`));
        return {
          text: scrub(String(x.result.result ?? '')), stop: x.result.subtype === 'error_max_turns' ? 'max_turns' : (last?.stop_reason || 'end_turn'),
          usage: x.result.usage || {}, toolsUsed, numTurns: x.result.num_turns ?? null,
          sub: { apiKeySource: r.init.apiKeySource, model: r.init.model, cli: r.init.claude_code_version || null, ms: Date.now() - t0,
            outputStyle: r.init.output_style ?? null, plugins: (r.init.plugins || []).map((p) => p.name), skills: (r.init.skills || []).length,
            commands: (r.init.slash_commands || []).length },
        };
      }
      const why = `${r.results.map((y) => y.result.result).join(' ')} ${r.err} ${r.stopped || ''}`.trim();
      if (/exceeded the \d+ output token maximum/i.test(why)) return { error: `output limit: ${why.slice(0, 200)}`, limit: true };
      if (SIGNIN_RE.test(why)) throw new SubscriptionStop(`Claude Code is not signed in: ${why.slice(0, 160)}`);
      if (PLAN_LIMIT_RE.test(why)) throw new SubscriptionStop(`usage limit: ${why.slice(0, 160)}`);
      if (attempt >= retries) {
        if (LIMIT_RE.test(why)) throw new SubscriptionStop(`usage limit: ${why.slice(0, 160)}`);
        return { error: why.slice(0, 300) || 'no reply' };
      }
      await new Promise((done) => setTimeout(done, (LIMIT_RE.test(why) ? 120000 : 15000) * (attempt + 1)));
    } finally {
      fs.rmSync(cwd, { recursive: true, force: true });
    }
  }
}
