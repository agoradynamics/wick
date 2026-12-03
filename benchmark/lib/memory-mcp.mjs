#!/usr/bin/env node
// The sessions test's three reader tools as a tiny MCP server (stdio, JSON-RPC), so a Claude Code session on the
// subscription can use them: list_files, read_file and recall, over one history's memory folder.
// The folder is WICK_MEMDIR (the directory that holds memory/). The names, descriptions and results match the tools
// that sessions-ab.mjs gives an API reader.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = process.env.WICK_MEMDIR;

export const TOOLS = [
  { name: 'list_files', description: 'List every file in your memory folder.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'read_file', description: 'Read one file from your memory folder, for example memory/index.md.', inputSchema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'], additionalProperties: false } },
  { name: 'recall', description: 'Run node tools/wick-recall.mjs "<question>" over your memory folder. It names the files most likely to hold the answer.', inputSchema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'], additionalProperties: false } },
];

function memoryFiles(dir) {
  const out = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = path.posix.join(rel, e.name);
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.md')) out.push(r);
    }
  };
  if (fs.existsSync(path.join(dir, 'memory'))) walk('memory');
  return out.sort();
}
const safePath = (p) => typeof p === 'string' && /^memory\/[A-Za-z0-9_\-./]+\.md$/.test(p) && !p.includes('..');

export function runTool(dir, name, input) {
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

function reply(id, result) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n'); }
function fail(id, code, message) { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n'); }

function handle(msg) {
  const { id, method, params } = msg;
  if (method === 'initialize') return reply(id, { protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'wick-memory', version: '1.0.0' } });
  if (method === 'tools/list') return reply(id, { tools: TOOLS });
  if (method === 'tools/call') {
    const text = runTool(DIR, params?.name, params?.arguments || {}).slice(0, 60000);
    return reply(id, { content: [{ type: 'text', text }] });
  }
  if (method === 'ping') return reply(id, {});
  if (id !== undefined) fail(id, -32601, `no method ${method}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (!DIR) { process.stderr.write('WICK_MEMDIR is not set\n'); process.exit(1); }
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      try { handle(JSON.parse(line)); } catch { /* a line that is not JSON-RPC is ignored */ }
    }
  });
}
