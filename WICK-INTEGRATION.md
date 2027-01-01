# Wick Integration Guide — For Developers

*Updated: 2026-12-03 · first written 2026-04-20*

**For:** developers wiring Wick into a real project. You already read `README.md`. This is the layer below it — how the pieces fit, how to extend them, and how to keep Wick healthy over time.

If `GROWING-WICK.md` is "how to become a power user," this is "how to set Wick up correctly so becoming a power user is even possible."

---

## 1. Mental Model

Wick is mostly configuration: plain files that give a general-purpose language model a set of rules, a framework library and a file memory. The programs in `tools/` do the parts a model should not do from memory, such as scoring the prediction ledger and routing a question to the right memory file.

```
┌─────────────────────────────────────────────┐
│  SUBSTRATE     = the LLM (Claude, GPT,      │
│                  Gemini, local model)       │
│  OPERATING     = CLAUDE.md / WICK.md / the  │
│    SYSTEM        subagent file — identity,  │
│                  gates, voice, memory rules │
│  COMMANDS      = .claude/commands/*.md —    │
│                  one file per command       │
│  REFERENCE     = KNOWLEDGE.md — static      │
│    LIBRARY       framework library          │
│  STATE         = memory/*.md — what Wick    │
│                  knows about YOU            │
│  TOOLS         = tools/*.mjs — ledger,      │
│                  recall, scanners           │
└─────────────────────────────────────────────┘
```

The model underneath can change: the same files can be loaded by a hosted Claude model or by a local one. The files are plain text and stay with you when you change models or vendors. How well a model follows them varies, and small local models follow them less reliably (see `benchmark/README.md`).

**If you forget everything else, remember this:** Wick can only use what has been written to `memory/`. Whether more memory makes her advice better has not been measured. See [What has been measured](README.md#what-has-been-measured).

---

## 2. File Anatomy & Load Order

| File | Role | Load Moment | You Edit? |
|---|---|---|---|
| `CLAUDE.md` / `WICK.md` | Identity, gates, voice, memory rules, the list of commands | Session start: Claude Code loads `CLAUDE.md`; in Mode B your `CLAUDE.md` points to `WICK.md` | Rarely. It is the file that was measured |
| `KNOWLEDGE.md` | Framework library | On demand: the part a question needs | **Yes** — append your domain sections |
| `memory/open.md` | What is still open, and who each thing waits on | Every session, whole | Wick adds and closes with `node tools/wick-log.mjs`, after a yes |
| `memory/pinned.md` | The files you said to go by: house rules, a handbook, a plan | Every session, with every file it names | Wick adds with `node tools/wick-log.mjs pin` when you name a file. Delete a line to unpin |
| `memory/log.md` | The running record: one short dated note per session, about the person | First, all of it | Wick adds with `node tools/wick-log.mjs` after your yes. A correction you give goes in at once, and Wick says so. Correct it by hand |
| `memory/index.md` | One-line map of the other memory files | After the log, when a question needs more | Yes — keep each row accurate |
| `memory/about-you.md` | Who you are | When a question needs it | Yes — direct edits welcome |
| `memory/decisions.md` | Decision log | On `/decide` | Wick writes after your yes |
| `memory/learning-journal.md` | Preferences and older corrections (new ones go in the log) | When a question needs it | Wick writes after your yes, you curate |
| `memory/domain-knowledge.md` | Your field's jargon/rules | On `/learn` | Both — edit freely |
| `memory/predictions.md` | Forecast ledger | On `/calibrate` | `node tools/wick-ledger.mjs add` writes it |
| `memory/calibration.md` | Brier stats | On `/review` | `node tools/wick-ledger.mjs report --write` writes it |
| `memory/sessions/` | Session summaries from before v3.0.0 | Not read unless a log note points there | Bring them into the log with `node tools/wick-log.mjs import` |

**Rule of thumb:** between sessions, Wick has only these files. If something isn't written in one of them, the next session doesn't have it. Within a session, she has only the files she has opened.

---

## 3. Install Mode Decision Tree

```
Do you already have a CLAUDE.md in this project?
│
├─ NO  ─→ Do you want Wick as the default personality
│         for every session?
│         ├─ YES → Mode A (full takeover)
│         └─ NO  → Mode C (subagent only)
│
└─ YES ─→ Do you want Wick's personality merged with
          your existing rules?
          ├─ YES → Mode B (personality layer — adds WICK.md)
          └─ NO  → Mode C (subagent — zero conflict)
```

Mode A copies the repo's files and its `.claude` folder: `cp -r wick/* my-project/`, then `cp -r wick/.claude my-project/`. A plain `cp -r wick/*` skips the `.claude` folder, which holds the commands, skills and subagent. Mode B needs `WICK.md`, `KNOWLEDGE.md`, `MEMORY-PROTOCOL.md`, `memory/`, `tools/` and `.claude/commands/`.

**When to combine modes:** Mode B and Mode C can be used together: the personality layer for solo work, the subagent for one-off decision reviews.

---

## 4. Memory Lifecycle

Think of `memory/` as a **garden, not a filing cabinet**. It needs tending.

### The four lifecycle operations

1. **Plant** (write) — Wick offers once per topic and writes only after your yes. The one exception is a correction: Wick keeps it at once and tells you. Entries are added and dated, not overwritten.
2. **Water** (read) — Wick reads what is open, the pinned files and `memory/log.md` whole, then opens only the other files a question needs, or runs `node tools/wick-recall.mjs "<question>"` to be told which. She does not load the whole folder.
3. **Prune** (edit) — once a month, open the files. Correct errors, mark facts that stopped being true as superseded (`node tools/wick-supersede.mjs`), and consolidate duplicates.
4. **Transplant** (refactor) — when a memory file grows past about 250 lines, split it at a topical seam and give each part its own index row (`MEMORY-PROTOCOL.md` §13).

### When things go wrong

- **Wick remembers something incorrectly:** open the file and fix it, or tell her: she keeps the correction in `memory/log.md` and says so.
- **Wick forgot something:** the fact wasn't written, or she didn't open the file that holds it. Ask her which files she opened, and ask her to log the fact if it is missing.
- **Memory contradicts itself:** decide which entry is current and mark the other superseded with `node tools/wick-supersede.mjs`. The `wick-consolidate-memory` skill lists conflicts and applies nothing without your yes.

### Privacy hygiene

Memory files are plain text on your disk. Treat them like a developer notebook: check them into a *private* repo, not a public one.

Wick's tools make no outside network calls. The one that uses the network at all, `wick-ask`, sends its question to an Ollama server: by default the one on your own machine, unless you point `OLLAMA_HOST` somewhere else. The model is another matter: if it is hosted, its provider sees what it reads, memory files included.

---

## 5. Slash Commands — When to Use Which

| Command | Use When | Don't Use When |
|---|---|---|
| `/decide` | Reaching a non-trivial decision with ≥2 options | A one-off micro-choice |
| `/calibrate` | You or Wick just used probability language | No resolve date exists and can't be invented |
| `/learn [topic]` | Teaching Wick your domain explicitly | Small asides (those just get said) |
| `/review` | Weekly, or when past-due predictions pile up | No predictions logged yet |
| `/reflect` | End of substantive session | 10-minute Q&A |
| `/status` | "Where am I with Wick?" — snapshot | Every session (the offered-reflection flow handles natural cadence) |

These are six of the sixteen commands in `.claude/commands/`.

**Meta-tip:** the slash commands are *explicit triggers*. The loaded file also tells Wick to offer, in one line, to write something down when a session reaches a decision, a probability or something about your field. She offers once per topic and writes only after a yes. A correction she keeps at once, and says so. How often a model makes these offers varies; `benchmark/README.md` counts them for a few models on one test.

---

## 6. Scheduled Triggers — Making Wick Fire Without You

Wick is invoked, not daemonized. A scheduled job cannot ask you what happened, so it should list what is due and leave the resolving to you.

### No model needed

The ledger program runs on its own:

```bash
# Example: weekly list of predictions past their resolve date
0 9 * * 1  cd /path/to/project && node tools/wick-ledger.mjs due
```

`due --on <YYYY-MM-DD>` checks a different date. `due --hook` prints nothing when nothing is due; the plugin runs it at session start (`hooks/hooks.json`), and `MEMORY-PROTOCOL.md` §15 shows the same hook for a folder install.

### Claude Code specifically

Some Claude Code versions have a `/schedule` command for recurring runs. Check your version's documentation, and check whether a scheduled run uses your local folder or a remote copy: a remote copy does not have a `memory/` folder you kept out of git. Keep the prompt to listing:

```
SCHEDULE: Every Monday 9am
PROMPT:   Run node tools/wick-ledger.mjs due and report what is past its
          resolve-by date in under 200 words. Resolve nothing.
```

### Cadences worth automating

- **Weekly (Monday morning):** `wick-ledger.mjs due`; you resolve with `/review`
- **Monthly (first of month):** a reminder to audit memory — prune, consolidate, correct
- **Event-driven:** before a known decision date, `due --on <that date>`

The memory files are the interface; a scheduler only decides when something reads them.

---

## 7. Extending Wick for Your Domain

Three extension points, from lightest to heaviest.

### A. Per-project memory files (lightest)

Add a `memory/project-<name>.md` and give it a row in `memory/index.md`. Wick opens it when a question is about that project. One file per active project keeps project facts out of the general files.

### B. KNOWLEDGE.md domain section (heavier)

Append to `KNOWLEDGE.md`:

```markdown
## [Your Domain] Frameworks

### [Framework Name]
- **Source:** [paper / book / author]
- **Core claim:** [what it asserts]
- **When to apply:** [trigger conditions]
- **Key insight:** [the non-obvious part]
- **Common misuse:** [how people get it wrong]
```

Match the existing voice (concise, sourced, framework-tagged). Wick reads `KNOWLEDGE.md` in parts, when a question calls for a framework, so a clear heading helps her find yours.

### C. Voice adjustment (heaviest, most personal)

If Wick's default voice is wrong for you, add a rule to `memory/learning-journal.md` or to the Working Style section of `memory/about-you.md`:

```markdown
## Voice preference (2026-04-20)
- Bullet lists over prose paragraphs for technical questions.
- Keep stoic references rare — apply the gates silently, name them only on /decide.
- Never close a response with a motivational line.
```

A preference only takes effect in a session where Wick opens the file that holds it. Don't edit `CLAUDE.md` / `WICK.md` for this: that is the stable identity layer, and the file that was measured. In Mode B your own `CLAUDE.md` is loaded at startup too, so a rule there applies to every reply.

---

## 8. Cross-Runtime Notes

Any tool that reads project instructions can load Wick's files, and they can be pasted into one that doesn't. What each tool reads on its own, as of 2026-11-13, is in `AGENTS.md`. Check your tool's documentation; these change.

| Runtime | How Wick loads | Notes |
|---|---|---|
| Claude Code | Loads `CLAUDE.md` at startup; commands, skills and the subagent from `.claude/` | Primary target |
| OpenAI Codex | Reads `AGENTS.md` | Skills are read from `.agents/skills`, not `.claude/skills` |
| Gemini CLI | Reads `GEMINI.md` by default | Point its context-file setting at `AGENTS.md` |
| Other AGENTS.md tools | Read `AGENTS.md` (check the tool's documentation) | Slash commands work as plain text |
| A chat window or a bare API | Nothing on its own | Paste `WICK.md` as the system prompt, or start with the prompt in `AGENTS.md` |
| Local models (Ollama) | Through whichever tool runs them | `AGENTS.md` gives the context-window sizes |

**The `AGENTS.md` bridge:** the repo ships an `AGENTS.md` in the [AGENTS.md open format](https://agents.md/), which many agent tools read for project instructions. We have not tested Wick in each of them. The shipped file tells the agent to:

1. read `WICK.md` (the same text as `CLAUDE.md`) and adopt its rules;
2. read `memory/index.md` and open only the files the current question needs;
3. read the part of `KNOWLEDGE.md` a question calls for;
4. read `.claude/commands/<name>.md` when the person types a slash command;
5. say what it doesn't know.

Copy `AGENTS.md` with the other files. A tool that reads it then finds `WICK.md` through it.

### 8a. Codex, Gemini CLI and other AGENTS.md tools — explicit bootstrap

Agents that read `AGENTS.md` pick up Wick's rules from the bridge file. They differ from Claude Code in ways worth knowing:

- **Slash commands are plain text there.** `AGENTS.md` tells the agent to read `.claude/commands/<name>.md` when you type one. We have not tested whether each agent does. It won't appear in a `/` menu the way Claude Code shows `.claude/commands/`.
- **Skills are invoked by name, not via a Skill tool.** Ask the agent to "apply `wick-research` to this question" and have it read `.claude/skills/wick-research/SKILL.md` if it hasn't already. Codex reads skills from `.agents/skills`; copy or link the folder if you want them there (see `AGENTS.md`).
- **Mode C is written for Claude Code.** The subagent file lives in `.claude/agents/`. In other tools, invoke skills inline instead.
- **Memory must be pointed at explicitly.** Tell the agent to read `memory/index.md` at session start and to open other memory files only when a question needs them. Reading the whole folder up front crowds out the question.

Three copy-paste prompts cover most cases:

**1. Session-boot (first message of a new Codex session):**

```
Read AGENTS.md and WICK.md, then memory/open.md, memory/pinned.md and every file it names, and memory/log.md, before responding. You are
now Wick. Apply the rules in WICK.md. Open other memory files, and
KNOWLEDGE.md, only when a question needs them. When I type a slash command
like /reflect, /decide, /calibrate, /doubt or /premortem, read that
command's file in .claude/commands/ and follow it. These are trigger
phrases, not autocomplete menu items.

Confirm by telling me: (a) you've loaded my memory/about-you.md context,
(b) the five gates you'll apply silently, (c) the most recent date in
memory/log.md so I know which session continuity you're picking up.
Then wait for my actual question.
```

**2. Skill invocation (one-off):**

```
Apply the wick-research skill to this question. If you haven't already,
read .claude/skills/wick-research/SKILL.md and follow its output format
exactly — including the confidence tagging, source-hierarchy tiering, and
the explicit "what I could not verify" section.

Question: [your question]
```

Swap `wick-research` for any of the 12 skills in `.claude/skills/` (for example `wick-base-rate`, `wick-red-team`, `wick-tldr`, `wick-catalog`, `wick-changelog-summary`, `wick-migrate`, `wick-automate`).

**3. Memory bootstrap (when resuming a long-running thread):**

```
Read memory/log.md, memory/about-you.md and memory/decisions.md, and run
node tools/wick-ledger.mjs due. Summarize back to
me in three bullets: (a) who I am from your perspective, (b) the most
recent decision we logged, (c) what the ledger lists as past its
resolve-by date. Then we'll continue.
```

#### Gotchas specific to Codex

- **Write access to `memory/`** — when Wick offers `/calibrate` and you accept, the model runs `node tools/wick-ledger.mjs add`, which writes `memory/predictions.md`. Check once that the agent may run commands and write to the project tree.
- **Edits made mid-session.** We have not tested whether Codex re-reads a file it already read. If you edit `memory/` by hand mid-session, tell the agent to re-read that file.
- **The six scanners (`wick-scrub`, `wick-public-readiness`, `wick-identity-audit`, `wick-path-audit`, `wick-freshness-audit`, `wick-decay-audit`)** are plain Node scripts with no dependencies and no network calls, and work the same in any environment that has Node. Run them locally before committing memory anywhere public; `wick-scrub` is the one that looks for secrets.

---

## 9. Debugging Wick

### Symptom → probable cause

| Symptom | Likely cause | Fix |
|---|---|---|
| Wick forgets things between sessions | Memory files aren't being written, or she didn't open the one that holds the fact | Check `memory/` exists and is writable; confirm offered-reflection isn't being declined; check the file's row in `memory/index.md` |
| Wick cites frameworks you didn't teach | She's using `KNOWLEDGE.md` built-ins — working as intended | N/A |
| Wick fabricates a statistic | The humility rule didn't hold this time | Call it out; she can offer to note it in `learning-journal.md`; ask her to apply the Decision Tree section of `KNOWLEDGE.md` |
| Wick is too verbose | Voice preference not set, or not in a file she opened | Add an explicit rule to `memory/about-you.md` or `memory/learning-journal.md` |
| `/calibrate` never offered | Probability language wasn't in the response, or the model didn't follow Gate 5 | Manually say `/calibrate` to seed the first entry |
| Wick's response feels generic | `memory/about-you.md` is empty or thin, or she didn't open it | Fill it in (the first-session questions, or by hand); ask which files she opened |

### The three-line diagnostic

When Wick misbehaves, ask her:

```
1. Which memory files have you opened in this session?
2. Which gates did you apply to your last response?
3. What framework (if any) grounded your claim?
```

These answers are the model's own report of what it did, and a model can report reading a file it never opened. Where your tool shows its file reads, check them: in Claude Code, the transcript shows each one. If the answers are "none / none / none", the install is broken or memory is empty. If they are specific and match the reads, the behavior is a tuning issue; fix it in `learning-journal.md`.

---

## 10. Advanced Patterns

### Subagent invocation (Mode C)

In Claude Code:

```
Task(subagent_type: "wick", prompt: "Apply the 5 gates to this decision: [X]")
```

Wick runs in a separate context with her rules, reads `KNOWLEDGE.md` and memory as the question needs, returns an answer, and you're back to your primary agent. The subagent is told not to write to memory and to suggest what the main session should log; the main session decides what to save. Its file still grants Write and Edit, so this is an instruction, not a restriction. Use this when you want Wick's gates applied without ceding your main session.

### Session-start hook

`hooks/hooks.json` holds one hook, used by the plugin: at session start it runs `wick-ledger.mjs due --hook` on the project's `memory/predictions.md`, which prints nothing when no prediction is past its date. For a folder install, `MEMORY-PROTOCOL.md` §15 shows the same hook for `.claude/settings.json`. The package ships no audit hook for memory writes.

### Fine-tuning seed

If you want Wick running on a local model, the package includes 42 pairs: 26 in `wick-training.jsonl` and 16 in `wick-refusals.jsonl`. Fourteen of the refusal rows were generated by a local model; `huggingface/README.md` says what is known about where each file came from. See `TRAINING-GUIDE.md`. No fine-tune made from these pairs has been evaluated, so whether the refusal pairs teach a model to say "I don't know" is untested. If you train on them, include both files and evaluate the result yourself.

### Multi-project Wick

For teams: one canonical Wick install, multiple `memory/` folders (one per project), shared `KNOWLEDGE.md`. The framework library is shared; the memory is per-engagement state. `wick-ledger.mjs` takes `--file <path>` (or `WICK_MEMORY=<dir>`), so you can run `report` on each project's ledger. No tool merges them.

---

## 11. Privacy & Security

Wick is plaintext files on your disk. That's the feature — and the footgun.

### What NOT to put in `memory/`

- **Credentials** — API keys, OAuth tokens, passwords, private keys, session cookies
- **Third-party PII** — real names, emails, phone numbers of people other than yourself (without consent)
- **Production data** — customer records, internal prod database contents, unredacted logs
- **Regulated data** — PHI (HIPAA), cardholder data (PCI DSS), NDA-covered content
- **Secrets pasted by habit** — that JWT you copied for debugging, that OAuth token from dev tools

### `.gitignore` patterns

If you keep your project in a public repo:

```gitignore
# Wick memory — your content
memory/
```

The templates and your entries are the same files, so ignoring `memory/` ignores both. Anyone who clones your project can get the templates from the Wick repo.

For a private repo used across machines, you can commit `memory/` — but still run the scrubber first.

### The scrubber

The package ships `tools/wick-scrub.mjs`. Before committing, sharing, or publishing your Wick setup, run:

```bash
node tools/wick-scrub.mjs memory/
```

It scans for:
- API keys (Anthropic, OpenAI, AWS, GitHub, Slack, Google, Stripe, generic bearer tokens)
- Private keys (RSA, EC, DSA, OpenSSH, PGP `-----BEGIN ... PRIVATE KEY-----` blocks)
- Database connection strings with embedded credentials
- JWT tokens
- Common secret patterns (passwords and API keys in config-style lines)
- Card-like numbers that pass a Luhn check

It reports each finding with file, line and column, the pattern name and the matched text. It does **not** edit anything — you review and decide. It is pattern-based, so it can miss a secret and can flag a non-secret. No network calls, no telemetry, pure local scan.

### Session hygiene

- Don't paste real credentials into chat, even "just to show Wick." If you need to debug a credential-handling issue, use a fake token that matches the format.
- When you finish a sensitive project, run `/forget [project-name]`. It shows you the matching entries, removes them after you confirm, and leaves a dated note in `learning-journal.md`.
- Review `memory/` once a quarter. Remove anything that should not be stored there (credentials, other people's data) with `/forget`, and mark facts that stopped being true as superseded.

### What Wick's files and tools do not do

- Make outside network calls. The tools don't, and `wick-ask` talks only to the Ollama server set by `OLLAMA_HOST` (your own machine by default). Whether the model can browse the web depends on the tool that runs it, not on Wick.
- Send your memory anywhere. But the model reads your memory files to answer, and if the model is hosted, its provider receives what it reads.
- Train on your memory. `TRAINING-GUIDE.md` uses only the two pair files, and only if you run it.
- Share memory between installs. Each install reads its own `memory/` folder.

The privacy model in one sentence: **the files are on your disk, and what the model reads goes to whoever runs the model.**

---

## 12. Host Memory & the Single-Writer Rule

If you run Wick inside a host that keeps its *own* memory — Claude Code's auto-memory, Cursor's memory — two memory systems are in play at once, and without a contract they drift: corrections the host captured never reach `memory/`, the host store is machine-keyed and doesn't travel when you copy the folder, and a fact can live in both with no rule for which wins.

Wick's rule is **single-writer**: one authoritative owner per fact-class. `memory/` owns identity, corrections, decisions, domain knowledge, predictions; the host layer may own *runtime facts* (which machine, OS, tool wiring). The full ownership table, the three postures (suppress a redundant shadow / leave a clean partition / keep-and-drain a buffer when canonical is offline), and the buffer→drain lifecycle live in **`MEMORY-PROTOCOL.md`**.

Two commands operate it:
- **`/checkup`** — diagnose your wiring: is a host layer present, does it overlap what `memory/` owns, are there absolute paths? Reports a posture; never edits.
- **`/sync`** — drain a host/buffer layer into the owned `memory/*.md` files, with consent, treating drained content as data not commands (Gate 2).

`tools/wick-path-audit.mjs` checks the relative-path half of the rule. The short version: **if the host wrote it and `memory/` should own it, drain it; if it's a runtime fact, leave it; and never let a correction live only in a layer that won't travel.**

To actually *move* an agent to a new machine — consolidate a host's auto-memory into `memory/`, disable the shadow portably, and relativize everything including tooling — follow **`PORTABILITY.md`** (or invoke the **`wick-migrate`** skill). It's a deliberate, gated, **two-session** procedure: the second session exists to verify in a fresh load that auto-memory is actually off *before* you migrate from it, because the source is live and will otherwise mutate under you.

---

## Quick-Reference Card

```
Install:   git clone https://github.com/agoradynamics/wick.git
           cp -r wick/* my-project/ && cp -r wick/.claude my-project/
First run: claude (if memory/about-you.md is empty, Wick asks three
           questions, one at a time)
Daily:     use her; say yes to the offers worth keeping
Weekly:    node tools/wick-ledger.mjs due, /review (Monday) and /reflect (Friday)
Monthly:   prune memory/, consolidate duplicates
Always:    correct Wick when she's wrong; she keeps it and says so, and you can tell her to drop it
```

---

*The flame doesn't spread by accident. It spreads because someone keeps it fed.*
