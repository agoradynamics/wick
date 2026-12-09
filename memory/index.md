# Memory Index

*Updated: 2026-12-03 · first written 2026-08-01*

The map of this agent's memory. **`open.md`, `pinned.md` and `log.md` are read every session, whole. Then open only the other file(s) you need** — do not
load the whole layer to answer one question. That is the context bulge, and it is avoidable.

**Faster path (zero model tokens):** `node tools/wick-recall.mjs "<what you need>"` names the top
file(s) directly, so you can skip reading this index and reasoning about it. Routing is *lookup*,
not judgment.

**Long files:** `node tools/wick-recall.mjs --index "<what you need>"` lists the matching *entries*,
one line each (8 by default), and `--get <id>` reads only the ones you pick. An entry tagged
`[superseded: …]` is skipped unless you pass `--include-superseded` (MEMORY-PROTOCOL.md §14).

> **Authoring rule — the index row IS the routing surface.**
> Each row below is what both a human *and* the router match against. Write it for **retrieval**,
> not for browsing: name the concrete nouns someone would actually ask about (tools, error
> messages, decisions, hostnames, domain terms), not a vague topic label. Measured: routing on
> curated rows beat routing on file bodies by **22 points**; adding the files' own headers took it
> from 84% → **91% recall@2**. A lazy row is the single biggest cause of a bad lookup.

## Core
- [log](log.md) — the running record, one short note per session: what this person told you, prefers, plans and changed, and what you gave them. Read this first, whole (2026-12-01)
- [open](open.md) — what is still open and who each thing waits on: promises, unanswered questions, things to book, buy, send or decide. Read every session (2026-12-03)
- [pinned](pinned.md) — the files this person said to go by: house rules, handbooks, plans, reference documents. Read every session (2026-12-03)
- [closed](closed.md) — what used to be open and how it ended (2026-12-03)
- [catches](catches.md) — the book of catches: what was brought up unasked, taken back, found or lost, each after a yes. Not read at the start (2026-12-07)
- [about-you](about-you.md) — who the human is: name, role, field, working style, preferences (2026-08-03)
- [domain-knowledge](domain-knowledge.md) — field-specific knowledge Wick has learned in conversation (2026-08-03)
- [decisions](decisions.md) — dated decision log: what we decided, why we decided it, the framework and tradeoffs behind each choice (2026-04-20)
- [learning-journal](learning-journal.md) — how this person works; what keeps recurring (2026-08-03)
- [failure-log](failure-log.md) — what went wrong, the diagnosis, and what now prevents it (2026-04-20)
- [curiosity](curiosity.md) — open questions, unknowns and gaps queued for research (2026-04-20)
- [predictions](predictions.md) — resolvable forecasts and probability estimates with resolve-by dates (Gate 5) (2026-04-20)
- [calibration](calibration.md) — how accurate my predictions have been: Brier score, hit rate, over/under-confidence bias (2026-11-13)

## Environment
- [toolchain](toolchain.md) — external tools the work assumes (call-by-name + env override) (2026-08-03)
- [machines/](machines/README.md) — per-host profiles: toolchain map, operational quirks, what breaks unattended runs (2026-06-28)
- [instincts/](instincts/README.md) — captured instincts and the observer pattern; graduation path to skills (2026-04-20)

---
*New file → add a row here in the same breath. An unindexed memory file is invisible to both the
human and the router. Keep the index **flat**: measured, hierarchical/nested indexes never beat
flat and sometimes collapse retrieval accuracy outright.*
