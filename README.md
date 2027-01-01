# Wick — The Flame-Carrier

*Updated: 2026-12-11 · first written 2026-04-20*
### The same Claude, with new habits

![Sam comes back to a made-up boat shed after a week and types: Hi, I'm back. Where were we? Wick answers with what was settled last Friday, the 180 dollar mooring fee due by 1 January, and the blue kayak waiting on a yes from Ruth.](assets/wick-where-were-we.gif)

Wick is a free set of text files you add to Claude Code. Come back after a week and it knows where you were. It tells you when it's guessing, works on what you can change, and keeps it short.

**By Agora Dynamics LLC** | [agoradynamics.dev](https://agoradynamics.dev/wick.html) | MIT, plain text, no account

---

## You come back, and it knows where you were

> **Hi, I'm back. Where were we?**
>
> Two things are open. The yes on the blue kayak is waiting on Ruth, and it's needed by 12 March. The $180 mooring fee is waiting on Sam. Last time you chose canoes over kayaks because the river is shallow, so is the blue kayak still wanted? If not, I can close that item. Otherwise, the next step is getting Ruth's answer.

That is a made-up boat shed and the smallest current Claude. It opened no files to say it. What's open, who it's waiting on, and the files you go by are in front of it from the start. We tried it on three made-up people, each with three projects over 36 separate sessions. Afterwards they sent ordinary requests that needed an old decision, a date that had moved or a house rule. For two of them Claude Code with its own memory ran beside it: Wick kept track on 68 of 71, and Claude Code on 63. For the third, Wick ran alone and kept track on 32 of 36. Three invented people are a good sign, not proof.

## What changes

Ask Claude about something that matters to you and you get a long, helpful answer. What you often don't get is which parts it isn't sure of. We put the same 57 everyday messages to the same Claude (Opus 5.5), with Wick 3.0 and without it:

| In 57 answers | Claude | With Wick |
|---|---|---|
| Says what it doesn't know or hasn't checked | 15 | **55** |
| Tells you what is and isn't in your hands | 14 | **29** |
| Says "my guess is…" and offers one | 0 | **25** |
| Words in an average answer | 358 | **264** |
| Gives three or more concrete steps | 55 | 55 |
| Raises a risk you hadn't mentioned | 57 | 57 |

The messages were written by AI models in the voice of ordinary people. An AI judge that didn't know which answer was which did the marking, and no person has checked its marks yet. [Every message, every answer and the rules](benchmark/README.md#test-7-which-moves-a-reply-makes-moves-abmjs) are in this repository.

In its own words, from three of those answers:

> I don't have a verified failure rate for warehouses your size, so I won't quote one.

> You can't control when she asks, but you can control whether "yes" automatically means "tonight."

> Could you realistically afford to buy out her share, outright or with a loan? My guess is that this is the real sticking point.

<details>
<summary><b>One message, both answers, whole</b></summary>

**The message**

> I'm thinking about starting a book club with my coworkers next month, and I want to make it really work this time. We had one last year that lasted like three weeks before everyone lost interest. I was hoping to get at least six people involved, and maybe we could meet on Thursday evenings. I don't know how to keep people engaged though, since most of them are pretty busy with their kids and everything.

**With Wick (228 words)**

> I'd rethink Thursday evenings first. For parents of young kids, that's often the hardest slot to protect, and a lunch hour or the last 45 minutes of a workday may get you more people than any engagement trick. You can't control how busy they are, but you can control how little the club asks of them:
>
> - **Meet monthly, not weekly.** Pick short books (under 250 pages or so), and let people come even if they haven't finished.
> - **Run it as a three-meeting trial.** "Three books, then we decide" is easier to say yes to than an open-ended commitment, and it gives you a natural point to adjust.
> - **Invite more than six.** If you want six in the room, aim for nine or ten on the list, since someone will always have a sick kid.
> - **Share the ownership.** Let a different person pick the book and bring a few questions each time.
>
> This is judgment, not research, and your coworkers can test it quickly: ask two or three of them what time they'd realistically make, and what made them drop off last time.
>
> What do you think killed last year's club? My guess is that the pace was too fast, so people fell behind and then felt awkward showing up. If it was the book choice or the time slot instead, I'd change the plan.

**The same Claude without Wick (376 words)**

> The biggest change I'd make is to design it for busy parents from the start: **meet monthly, keep the books short, and make it fine to show up without finishing.** Book clubs often die because people fall behind, feel guilty, and stop coming.
>
> **Schedule**
> - Meet every 4-5 weeks. If last year's club was weekly, that may be what killed it.
> - Reconsider Thursday evenings, which can be tough with kids' dinners and bedtimes. Poll people on lunch, right after work, or 8:30pm on video.
> - Once you pick a slot, keep it fixed (e.g. the second Thursday) and cap it at an hour.
>
> **Books**
> - Stay under about 250 pages, and pick titles with a good audiobook so people can listen while commuting or doing chores.
> - Start with something fast and fun, not something worthy.
> - Have the group vote from a shortlist of three, then rotate who makes the shortlist so it isn't all on you.
>
> **Engagement**
> - Invite 8-10 people to reliably get six, and ask them individually rather than by group email.
> - Pitch it as a three-book trial. "January through March, then we decide" is much easier to agree to than an open-ended commitment.
> - Bring three or four opinion questions, like "Who was the most annoying character?" Include some that people who didn't finish can answer.
> - Have food, and leave time to just chat. For many people, that's the real draw.
>
> Since you're starting in January, I'd send the poll and choose the first book by mid-December, so people can read over the holidays. Aim for a first meeting in mid-to-late January.
>
> Here's an invite you could adapt:
>
> > "I'm starting a low-key book club in January: one short book a month, one hour, audiobooks count, and you can come even if you didn't finish. We'll try three books and see if we like it. Want in? If so, what works best: lunch, right after work, or a weeknight evening?"
>
> Do you know why last year's fizzled? If it was the pace, this should help a lot, but if it was the book choices or the group dynamic, I'd adjust the plan. If you tell me what your coworkers are into, I can also suggest a first shortlist.

We chose this message because it shows the difference clearly. Not every pair does.

</details>

## Five questions before every answer

Claude reads one file of 111 lines at the start of every session. It asks for five checks, made silently:

1. **Can this person change it?** If not, say so, and find the part they can.
2. **Do I know this, or does it only sound true?**
3. **Is the question clear enough?** If not, ask one thing and offer a best guess.
4. **What would someone who disagrees say?** And what would show each side wrong?
5. **If I give a chance, can we check it later?** Then offer to write it down with a date.

Claude can do all of this without Wick, and sometimes it does. Wick asks for it every time. The first two show clearly in its answers. The third shows a little: it asks you fewer questions, and often says what it suspects. The last two don't show yet. There, Claude with Wick and Claude without it came out the same.

## What comes with it

- **A list of what's open, and who it waits on.** Come back after a week and ask where things stand. It starts with what's done, what isn't, and what's waiting on you
- **The files you go by, always in view.** Name a handbook or a plan once, and it loads with every session
- **A log about you, with your yes.** At the end of a session it offers one short note: what you said, want and decided. You can read, change or delete any line
- **A prediction ledger** that a program scores, beside no-skill baselines, so you can see whether your confidence is earned
- **A decision log** with the reasons behind each choice
- **A library of thinking frameworks**, read when a question calls for it (philosophy, decision science, forecasting, research methods)
- **Sixteen commands and twelve skills**, and small Node programs with no dependencies

## What it doesn't do

- **It doesn't make Claude smarter.** On 520 test items, the five checks didn't make its confidence more accurate, its right answers harder to talk it out of, or its decisions freer of common traps
- **Claude on its own covers a little more.** On 30 research questions it covered 99.7% of what was asked. With Wick it covered 96.7%, in half the words. If you want the fullest answer, you don't need Wick
- **We don't know which one people like better.** Nobody has asked them. When other AI models were the judges, they picked the longer answers about 85 times in 100
- **It isn't a service.** Wick's own tools make no network calls and collect nothing. A hosted model's provider sees what the model reads, memory files included, as with any chat

**Who it's for:** people who bring Claude decisions, plans and problems, and want to see where it's unsure. Developers who want that record as files in their own project, under their own version control.

**Start here:** pick an install mode under [Quick Start](#quick-start--install-modes), or take a zip from [the download page](https://agoradynamics.dev/wick.html).

---

## What has been measured

Most packages like this ship without numbers. Until v2.0.0 so did this one. Here is what we now know, and what we don't. Square brackets hold 95% intervals. The results from November 30 on are from Claude Code on a subscription, not the API. Decisions, calibration and the trial with models as raters were measured with v2.0.0 and not run again. The numbers given for v3.0.0 are for that version's file. v3.1.0 changed only its memory section, and was tested again for declining and for keeping track.

**What Wick changes**

- **The moves a reply makes.** On 57 everyday messages, replies with Wick said what they didn't know or hadn't checked 55 times, against 15 (+70 points [53, 86]), and told the person what is and isn't in their hands 29 times, against 14 (+26 [11, 44]). They were 94 words shorter [81, 107]. Asking a useful question, saying what would change the advice, giving a first answer early, concrete steps and unmentioned risks came out the same, within the noise.
- **The same on other requests.** On 50 more requests, 31 of the replies with Wick said what they didn't know, against 7 without it. This is a count of phrases, not a judge's mark.
- **Keeping track, v3.1.0.** We tried it on three made-up people, each with three projects over 36 separate sessions. Afterwards they sent ordinary requests that needed an old decision, a date that had moved or a house rule. For two of them Claude Code with its own memory ran beside it: Wick kept track on 68 of 71, and Claude Code on 63. For the third, Wick ran alone and kept track on 32 of 36. By person, Wick and Claude Code: 35 and 30 of 35, then 33 and 33 of 36. In those two people's sessions themselves both used about the same number of earlier things per reply (7.8 and 7.9). An AI judge did the marking.
- **Old notes that may have changed, v3.2.0.** A note that something is down or away gets repeated after it has changed. On new cases written by another model, Wick 3.1 went by how things are now in 3 of 12, Claude Code's own memory in 9, and v3.2.0 in 11. v3.2.0 does this with a start-of-session program that names the files changed since the old note, not with a rule. A sentence telling it to look again worked one day and not the next. v3.2.1 shortened the start text so that it costs a small local model less; on 12 further cases it got 12 of 12, as did v3.2.0 beside it. See Test 10.
- **Corrections that stick, v3.3.0.** Someone corrects a reply and simply leaves. Five sessions later the same mistake could come back. On 20 new made-up cases, v3.3.0 went by the correction in 20, v3.2.1 in 3, and Claude Code's own memory in 19. v3.2.1 asked first whether to keep it, and nobody answered. So this closes a gap Wick had; it isn't shown to be better than Claude Code's own memory. See Test 11.
- **What does the work.** We took a finished folder apart. Without the log it kept track on 11 of 20 requests; with only the rules, 3; with everything, 20. The log of short dated notes, written by each session for the next, is the memory. The rules shape the answers. See Test 9.
- **Its log on its own, v3.0.0.** The design through v2.0.0 lost to plain 150-word notes by 25 to 31 points in three readings. We rebuilt it around one short log about the person. On 48 histories it had never seen, the new design answered 77.1% right and plain notes 66.7%: a difference of +10.4 [-2.1, 25.0]. Reading the same memories an hour apart moves a score by several points: an earlier reading, with a draft of the loaded file, gave 70.8% each. So Wick's memory is now about level with plain notes, and far better than it was: 38.2 points against the same yardstick [18.8, 56.9]. It does not show that Wick's memory beats plain notes.

**What it doesn't change, as far as we can show**

- **Decisions.** On 520 items each for Claude Haiku 5.5 and Opus 5.5, the five gates did not improve calibration, holding a right answer under pushback, spotting an ambiguous question, or avoiding decision traps. On two of those eight checks the whole file did worse than no file. The arms ran one after another, so part of any difference may be the hour. The verdict was set by a rule written first.
- **A model's calibration.** Seeing its own resolved forecasts did not improve either model's Brier score. That says nothing about a person who keeps a ledger for months.
- **How much of a question it answers.** On 30 research questions, plain Claude covered 99.7% of what was asked and Wick covered 96.7%, in half the words. Wick left no part out completely. It answered 11 of 140 parts only in part, where plain Claude had 1.

**What nobody has measured yet**

- **Whether people prefer it.** In a trial with models as raters, they chose plain Claude's longer replies about 85 times in 100. Models are known to favour length, and they are not people. The test with people is built (`benchmark/preference-ab.mjs`) and waits for real requests.
- Anything over months of one person's real use.

**What we learned about the loaded file**

- **It is 111 lines.** Through v1.9.1 it was 349 lines and about 8,600 tokens.
- **The old file made Claude worse at one thing it was written for.** On 200 public reading questions, half of which cannot be answered from the passage, Claude Opus 5.5 declined 45% of the unanswerable ones with no system prompt and 30% with the v1.9.0 file (strict scoring by a second model). With the v2.0.0 file: 50%. With one plain sentence telling it to say "I don't know": 63%.
- **So the shorter file removed the harm. It did not beat one sentence.** If all you want is a model that declines when the text lacks the answer, one sentence does it.
- **v3.0.0 ends with that sentence.** On 300 such questions, in the same minutes, Claude Opus 5.5 declined 49% of the unanswerable ones with the v3.0.0 file and 37% with v2.0.0's, and got as many of the answerable ones right. Another model graded this run than the one above, so compare only these two numbers with each other.
- **A harmless-looking rewording broke the file on a small model.** Our first wording for v3.0.0 changed "I don't know. Here is how I'd find out." into "You don't know. Say how you would find out". Claude did as well as before. A 7B local model lost everything the file had given it, because it copies sentences and the sentence was gone. The release test caught it, and the repaired file passed on 400 questions nobody had looked at.
- **Small local models mostly ignore long instruction files.** A 7B model showed the v1.9 file's habit of offering to log a gap in 2 of 300 answers.
- **The same Claude, with the same file and settings, can behave differently an hour later.** One version showed its file names or level numbers in 16 of 30 replies, and about an hour later in 3 of the same 30. We now run every version in the same minutes, and we would distrust any comparison that didn't.

- **A block of facts at the start of the prompt costs a small model.** With the start text v3.2.0 printed in front of it, qwen2.5:7b answered more of the questions that have no answer and scored 5.7 to 7.3 points lower. v3.2.1 prints less, and the cost fell to 1.0 [-3.7, 1.7]. Claude stayed within the noise. If you run a small local model in Claude Code and want none of it, take the start hook out of `.claude/settings.json`.

The tests, the tables and how to run them yourself are in [`benchmark/README.md`](benchmark/README.md).

---

## Quick Start — Install Modes

First, clone the repo:

```bash
git clone https://github.com/agoradynamics/wick.git
```

Then pick one of the three install modes:

### Mode A: Full Takeover (fresh project, no existing CLAUDE.md)

```bash
cp -r wick/* my-project/
cp -r wick/.claude my-project/
cd my-project && claude
```

The second line matters: `cp -r wick/*` skips folders whose names start with a dot, and the commands, skills and subagent live in `.claude/`. Claude Code reads `CLAUDE.md` at startup, so the rules, the commands and the memory folder are all in place. `.claude/settings.json` holds the start-of-session hook (v3.2.0). If your project already has a `.claude/settings.json`, the copy replaces it: add the `SessionStart` hook from ours to yours instead.

### Mode B: Personality Layer (existing project with your own CLAUDE.md)

**Don't overwrite your CLAUDE.md.** Use the safe-install file:

```bash
cp wick/WICK.md wick/KNOWLEDGE.md wick/MEMORY-PROTOCOL.md my-project/
cp -r wick/memory wick/tools my-project/
mkdir -p my-project/.claude && cp -r wick/.claude/commands my-project/.claude/

# Add one line to YOUR existing CLAUDE.md:
echo "" >> my-project/CLAUDE.md
echo "@WICK.md" >> my-project/CLAUDE.md
```

`WICK.md` points to the memory folder, the ledger and recall programs in `tools/`, the commands and `MEMORY-PROTOCOL.md`, so all of them are copied. Your rules and Wick's are then read together at startup. For the start-of-session lines (v3.2.0), add the `SessionStart` hook from Wick's `.claude/settings.json` to your project's `.claude/settings.json`.

### Mode C: Specialist Sub-Agent (invoke Wick on-demand)

Keep your existing CLAUDE.md completely untouched. Ship Wick as a callable specialist:

```bash
mkdir -p my-project/.claude/agents
cp wick/.claude/agents/wick.md my-project/.claude/agents/
cp wick/KNOWLEDGE.md my-project/
cp -r wick/memory my-project/
```

Now in any Claude Code session, invoke Wick with:
```
Task(subagent_type: "wick", prompt: "analyze this decision using your 5 gates: [your question]")
```

Wick runs in a fresh sub-agent context, returns an answer, and you're back to your primary agent. The subagent is told not to write to memory; the main session decides what to save.

### Mode D: Claude Code plugin (first cut)

```
/plugin marketplace add agoradynamics/wick
/plugin install wick@agora-dynamics
```

The plugin carries the sixteen commands (as `/wick:calibrate` and so on), the twelve skills, the subagent, an output style with Wick's rules (turn it on with `/output-style`), a session-start check that lists predictions past their resolve date, and the start of a session: what has waited and for how long, and the files changed since. It does not create a `memory/` folder: copy `memory/` from this repo into your project. The manifest passes `claude plugin validate` (Claude Code 2.1.321, with warnings: no icon, and a note that `CLAUDE.md` at a plugin's root is not loaded, which is why the rules ship as an output style). It has not been installed end to end by us. If it fails for you, please open an issue.

### Which mode to pick

| Situation | Use |
|---|---|
| Fresh project, want Wick as primary | **Mode A** |
| Existing project, want Wick as primary personality | **Mode B** |
| Existing project, want Wick as on-demand specialist | **Mode C** |
| Want all three — Wick full, layer, AND subagent | Combine A or B with C |

> **Warning:** Mode A overwrites any existing CLAUDE.md. Use Mode B or C for existing projects.

---

## Portability

Wick is plain markdown and small Node programs. The memory files, the framework library, the commands and the rules are files you own. You can move them between tools, track them in git and read them yourself.

What each tool reads on its own. Rows marked *checked* were read in that tool's documentation on 2026-11-13. All of this changes, so check yours.

| Tool | How Wick works there |
|---|---|
| **Claude Code** | Reads `CLAUDE.md` at startup. Commands and skills load from `.claude/`. The main target. *Checked.* |
| **OpenAI Codex** | Reads `AGENTS.md`, which points to `WICK.md`. It reads skills from `.agents/skills`, so copy or link `.claude/skills` there if you want them. *Checked.* |
| **Gemini CLI** | Reads `GEMINI.md` by default; point its context file at `AGENTS.md`. It reads skills from `.gemini/skills` or `.agents/skills` and asks before activating one. *Skills path checked.* |
| **Other tools that read `AGENTS.md`** | The bridge tells the agent to read `WICK.md` and `memory/index.md`. Commands work as text: the agent reads the command's file. We have not tested these tool by tool. |
| **Chat interfaces and APIs** | Paste `WICK.md` as the system prompt. There is no file memory unless you paste that too. |
| **Local models (Ollama, LM Studio)** | Paste `WICK.md` as the system prompt. It is about 1,500 tokens on a Qwen tokenizer and fits a 4,096-token window. Small models follow it less reliably than large ones: see `benchmark/README.md`. |

Through v1.9.1 this section claimed more than we had checked, including that the full file "works with any local model". At Ollama's default 4,096-token window that file (about 5,800 Qwen tokens) did not fit and was cut. The v2.0.0 file fits.

---

## Compared to…

Many packages now give away personas, markdown memory and thinking skills, and Claude Code ships file memory of its own: an index file it loads at startup and topic files it reads when needed. What is less common here is a prediction ledger scored by a program, and the habit of measuring the package's own claims. The fair comparison for Wick's memory is the memory your tool already has, not no memory at all.

Credits, and how they relate:

| Project | Relation to Wick |
|---|---|
| **[affaan-m/everything-claude-code](https://github.com/affaan-m/everything-claude-code)** | Wick's instinct pattern is ported from here (see `memory/instincts/README.md`). It is a larger harness for Claude Code; Wick is smaller and centred on memory, frameworks and the ledger. |
| **[mattpocock/skills](https://github.com/mattpocock/skills)** | Wick's one-question-at-a-time and propose-your-own-answer patterns come from its `grill-me` skill. It is a skill library; the two can be installed together. |
| **[anthropics/skills](https://github.com/anthropics/skills)** | Wick's skills follow the same SKILL.md format; CI validates them. |
| **Your tool's own memory** (Claude Code auto memory, Cursor rules, Claude Projects) | These keep context inside one tool. Wick's memory is files in your project that any tool can read. Whether Wick's way of writing memory beats them has not been measured; see below. |

If you want only cross-tool instructions, an `AGENTS.md` alone is simpler. If you want a large skill library or a harness built for one tool, the projects above fit better.

---

## How It Works

```
┌─────────────────────────────────────────────┐
│         CLAUDE (the base model)             │  ← General intelligence
├─────────────────────────────────────────────┤
│         CLAUDE.md (personality + gates)     │  ← Wick's operating system
├─────────────────────────────────────────────┤
│         KNOWLEDGE.md (frameworks)           │  ← Reference library
├─────────────────────────────────────────────┤
│         memory/*.md (your context)          │  ← Accumulated intelligence about YOU
├─────────────────────────────────────────────┤
│             = WICK                          │  ← The emergent result
└─────────────────────────────────────────────┘
```

**No fine-tuning, no extra API key, no server.** It runs on the model you already use, from files in your project.

---

## What's in the Box

| File | Purpose |
|------|---------|
| `CLAUDE.md` | The loaded file: the say-what-you-don't-know rule, five gates, voice, charter and memory rules. 111 lines |
| `WICK.md` | The same text as `CLAUDE.md`, byte for byte, for Mode B. `tools/wick-mirror.mjs` writes it and CI checks it |
| `AGENTS.md` | A short bridge for tools that read `AGENTS.md` (Codex reads it; others are listed under Portability). It points them to `WICK.md` and `memory/log.md` |
| `KNOWLEDGE.md` | Framework library: philosophy, game theory, Bayes, Gigerenzer heuristics, decision science, biases, methodology, operationalized epistemic humility |
| `GROWING-WICK.md` | Week-by-week guide to filling the memory folder |
| `WICK-INTEGRATION.md` | Dev-facing integration guide — install modes, memory lifecycle, extensions, cross-runtime, debugging, privacy & security |
| `MEMORY-PROTOCOL.md` | Single-writer memory rule — how Wick's `memory/` coexists with a host's auto-memory (Claude Code, Cursor); ownership table, buffer→drain, relative-path rule |
| `PORTABILITY.md` | Migration procedure — make an agent fully portable by folder copy: freeze + verify host auto-memory, consolidate into `memory/`, relativize to the launch dir, verify behavior not form. Includes the **machine-awareness layer** (recognize the host, load its toolchain/quirks, or bootstrap a new one) |
| `memory/toolchain.md` + `memory/machines/` | Machine-awareness templates — toolchain requirements (call-by-name + env override) + thin per-host profiles keyed by hostname |
| `.claude/skills/` | On-demand skills — consolidate-memory, code-review, security-review, simplify, tldr, red-team, base-rate, research, catalog, changelog-summary, migrate, automate (12 skills, spec-compliant per agentskills.io) |
| `benchmark/` | Eight with/without tests: `track-ab.mjs` (keeping track over many sessions), `moves-ab.mjs` (which moves a reply makes), `gates-ab.mjs` (declining when a passage lacks the answer), `decisions-ab.mjs` (the gates and decisions), `sessions-ab.mjs` (memory across sessions), `pushback-ab.mjs`, `preference-ab.mjs` and `ledger-ab.mjs` (a ledger and calibration). Their results, and three manual seed tasks |
| `tools/wick-recall.mjs` | Zero-model-token memory router — names the files most likely to hold the answer (BM25 over index rows + headers + bold lead-ins). It matches only what the index rows and headers say, so it is as good as the rows are. For long files, `--index` lists the matching *entries*, one line each (8 by default) and `--get <id>` reads only those (MEMORY-PROTOCOL.md §14) |
| `tools/wick-ask.mjs` | Ask your memory a question and get the answer *from it* — or a plain "memory doesn't hold this". Router → paragraph chunks → a local model via ollama; no API key, no spend. On the publisher's own memory layer (not shipped): 17/24 answerable right, 24/24 unanswerable refused (MEMORY-PROTOCOL.md §9) |
| `tools/wick-supersede.mjs` | Retire a fact that changed without erasing it — writes the new entry and tags the old one `[superseded: <date> → <id>]`; recall and ask skip it unless `--include-superseded` (MEMORY-PROTOCOL.md §14) |
| `tools/wick-selfcheck.mjs` | End-to-end checks for stepwise retrieval and superseding: throwaway memory layers, the real CLIs, no dependencies, no model |
| `tools/wick-release-check.mjs` | Release gate — every surface that names the version (wick-meta, CHANGELOG, README, git tag; `--site` adds the build script + download page) must agree, or it exits 1 |
| `tools/wick-ledger.mjs` | The prediction ledger as a program: `add`, `due`, `resolve`, `report`. Brier scores and baselines are computed by code, not by the model. Each entry has a stable `@id`, so `resolve @a3f9 true` reaches the same entry however many others were resolved first |
| `tools/wick-log.mjs` | Adds a session's note to `memory/log.md`, and can only add: every earlier note is checked to be still there before the file is saved. `import` brings in an older folder's `memory/sessions/` (MEMORY-PROTOCOL.md §16) `open` and `close` keep the open list, `pin` names a file to load every session (§17) |
| `tools/wick-mirror.mjs` | Keeps `WICK.md` identical to `CLAUDE.md` (`--check`, `--write`) |
| `.claude-plugin/`, `hooks/`, `output-styles/` | The Claude Code plugin: manifest, marketplace entry, session-start ledger check, and Wick's rules as an output style |
| `tools/wick-scrub.mjs` | Pre-commit secret scanner for `memory/` — catches API keys, tokens, credentials before you push |
| `tools/wick-path-audit.mjs` | Pre-commit absolute-path scanner — flags non-portable paths in `memory/` + config before the folder moves |
| `tools/wick-freshness-audit.mjs` | Temporal-provenance scanner — every memory file stamped `Updated · host · first written`, every index row dated, and the index actually agreeing with the files. `--fix` backfills a whole layer from `git log` |
| `tools/wick-decay-audit.mjs` | Separates memory about the world from `[patch: ...]` workarounds for one model's behaviour, so the workarounds can be re-tested when the model changes instead of deleting everything |
| `tools/wick-identity-audit.mjs` | Flags lines in `.md` files that tell the model it *is* an expert in something, which tend to make a model perform confidence it can't back; practice-based wording passes (run in CI) |
| `tools/wick-public-readiness.mjs` | Scans for internal model identifiers, endpoints, codenames and role names before anything is published (run in CI) |
| `tools/wick-observer.mjs` | A Claude Code PostToolUse hook that logs tool calls to `memory/.observations.jsonl` for the `wick-automate` skill to mine. No model, no network |
| `memory/log.md` | Template: the running record, one short note per session, read first and whole |
| `memory/open.md`, `memory/closed.md` | Templates: what is still open and who each thing waits on, and what was closed and how |
| `memory/pinned.md` | Template: the files you said to go by. They load with every session |
| `memory/about-you.md` | Template: who you are, your field, your preferences |
| `memory/decisions.md` | Template: decision log with framework citations |
| `memory/learning-journal.md` | Template: what Wick learns about working with you |
| `memory/domain-knowledge.md` | Template: your field's concepts, jargon, rules |
| `memory/predictions.md` | Template: prediction ledger with Brier scores |
| `memory/calibration.md` | Template: running accuracy stats |
| `wick-training.jsonl` | 26 analytical-discipline training pairs (for fine-tuning, optional) |
| `wick-refusals.jsonl` | 16 epistemic-humility pairs (for fine-tuning, optional) |
| `TRAINING-GUIDE.md` | Guide for fine-tuning a local offline model (advanced, untested by us end to end) |
| `.claude/agents/wick.md` | Sub-agent definition — invoke Wick as a focused sub-agent via the Task tool (Mode C) |

---

## First Conversation

The loaded file tells the model that if `memory/about-you.md` is empty, it should say so and ask three questions, one at a time:

```
Wick: This is our first conversation, and my memory files about you are
      empty. Three quick questions, one at a time. What do you do?

You:  I'm a product manager at a fintech startup.

Wick: What are you working on right now?

You:  A payments feature that launches next month.

Wick: And how do you like answers: brief, deep, or match the question?

You:  Match the question.

Wick: Shall I save that to memory/about-you.md?
```

What it saves, after your yes, is what the next session can read.

---

## Commands

Sixteen slash commands. They ship as `.claude/commands/*.md` files (Claude Code surfaces them in the `/` menu). In a tool with no command menu, the agent reads the command's file when you type its name.

### Core (6)

| Command | What It Does |
|---------|-------------|
| `/reflect` | End of a session: one short note in `memory/log.md` about what you said, want and decided, and at most two other updates. Nothing is written without your yes |
| `/calibrate` | Log a prediction with probability and resolve date |
| `/decide [topic]` | Structured decision analysis through all five gates |
| `/learn [topic]` | Teach Wick your domain — it asks questions and saves knowledge |
| `/review` | Review predictions, resolve past ones, compute Brier scores |
| `/status` | Quick state check — memory files, pending predictions, calibration |

### Analytical (6)

| Command | What It Does |
|---------|-------------|
| `/premortem [project]` | "It's six months from now and this failed. What went wrong?" — preparation-for-adversity before a decision commits |
| `/steelman [position]` | Construct the strongest version of a position before disagreeing with it |
| `/frame [framework]` | Explicitly invoke a named framework from `KNOWLEDGE.md` — e.g. `/frame adversarial-convergence` |
| `/doubt [claim]` | Gate 2 (Assent) applied hard — base rate, falsifiability, alternative explanations |
| `/forget [topic]` | Graceful memory deletion with audit trail — privacy hygiene done right |
| `/audit` | Self-critique memory files — flag stale entries, contradictions, consolidation candidates |

### Lifecycle (2)

| Command | What It Does |
|---------|-------------|
| `/evolve` | Cluster `memory/instincts/*.yaml` entries and propose graduations — to skills, to `KNOWLEDGE.md`, or to `learning-journal.md` |
| `/promote [instinct-id]` | Promote a `scope: project` instinct to `scope: global` — for behaviors observed in 2+ projects |

### Memory-wiring (2)

| Command | What It Does |
|---------|-------------|
| `/checkup` | Diagnose memory wiring — detect a host auto-memory shadow layer, flag fact-class overlap, scan for absolute paths; report a posture (reports only, never edits) |
| `/sync [source]` | Drain a host/buffer memory layer into your canonical `memory/*.md`, with consent — classify by ownership, validate as data, fold with provenance |

### On-Demand Skills (12)

Skills live in `.claude/skills/` and load only when invoked — they add capability without bloating the main prompt. See `.claude/skills/README.md` for the full index.

| Skill | What it does |
|---|---|
| `wick-consolidate-memory` | Memory hygiene pass — flag duplicates, stale facts, conflicts |
| `wick-simplify` | Review code for reduction — dead code, duplication, over-abstraction |
| `wick-code-review` | Code/PR review through Wick's 5 gates, severity-classified |
| `wick-security-review` | Security-focused review — OWASP Top 10 + agentic-specific threats |
| `wick-tldr` | Faithful summarization with flagged omissions |
| `wick-red-team` | Adversarial critique of a plan (inverse of `/steelman`) |
| `wick-base-rate` | Force base-rate reasoning before a probability estimate |
| `wick-research` | Structured research with CRAAP test and source hierarchy |
| `wick-catalog` | Extract structured fields from a source — paper, web page, API doc, UI — and save a queryable record to `memory/catalog/` |
| `wick-changelog-summary` | One-paragraph narrative from a CHANGELOG.md version entry — for release notes, blog posts, social copy |
| `wick-migrate` | Make an agent portable between machines: consolidate a host's memory into `memory/`, relativize paths (see `PORTABILITY.md`) |
| `wick-automate` | Notice a task repeated often enough to automate and propose a program or a skill for it; never builds one unasked |

**Adding your own skills:** create `.claude/skills/<name>/SKILL.md` with frontmatter. See the directory README for the format and examples.

#### Catalog skill — worked example

Wick's `wick-catalog` skill is source-agnostic: papers, web pages, API docs, UI screenshots, tools you're evaluating. Here's the pattern applied to one category from the popular [public-apis/public-apis](https://github.com/public-apis/public-apis) list — Weather APIs:

```
You: use wick-research: weather APIs with a free tier and HTTPS
Wick: [returns 3-5 candidates from public-apis/public-apis]

You: catalog OpenWeatherMap and 7Timer using wick-catalog
Wick: [creates memory/catalog/weather-openweathermap.md
       and memory/catalog/weather-7timer.md, each with the API schema —
       provider, auth, free-tier, https, cors, endpoints-of-interest, rate-limits, captured-date]
       [appends both to memory/catalog/INDEX.md]
```

Now `memory/catalog/` is a queryable index *you* own. Next time you need a weather API, the catalog is there to read before searching again. Same pattern works for papers in a literature review, components in a UI audit, or vendors in a procurement decision.

**Why the catalog skill ships empty:** Wick doesn't pre-bake a public-APIs catalog into the package. Upstream lists update weekly; a baked-in catalog would bit-rot the day after release. Wick ships the *engine*, you point it at the sources you care about, the catalog grows where it earns.

---

## Growing Wick

The memory folder grows as you save to it. **[GROWING-WICK.md](GROWING-WICK.md)** is a week-by-week guide to filling it:

- **Week 1:** who you are and how you work
- **Week 2:** your domain, your first predictions, editing memory by hand
- **Week 3:** extending `KNOWLEDGE.md`, resolving predictions, reviewing decisions
- **Week 4:** reading your calibration report once enough predictions have resolved

Whether a fuller folder gives better answers is what the sessions test below measures.

---

## Memory & Privacy

All memory is **local files on your disk**:
- Plain markdown in the `memory/` folder
- You can read, edit, delete, or git-track them
- Wick's tools make no network calls and collect nothing
- When the model reads a memory file, that text goes to whoever runs the model, as any chat message does. With a hosted model, that is the provider; with a local model, it stays on your machine

### What NOT to put in `memory/`

Wick's memory files are plaintext on disk. If you commit them to a *public* repository, everything in them becomes public. Do not store:

- **Credentials:** API keys, tokens, passwords, private keys, OAuth secrets
- **Third-party PII:** real names, emails, phone numbers, addresses of people other than yourself (without their consent)
- **Production data:** customer records, internal prod database contents, unredacted logs
- **Regulated data:** PHI (HIPAA), cardholder data (PCI), anything under an NDA
- **Session tokens / cookies:** copy/pasted from dev tools

**`.gitignore` recommendation for public repos:** add `memory/` to `.gitignore`, keep a separate private repo or private branch for memory sync across machines.

**Before sharing a memory file:** run `node tools/wick-scrub.mjs memory/` (v1.0+) to flag accidental secret inclusions. The tool scans for common secret patterns (API keys, tokens, private keys, connection strings) and reports findings with line numbers.

Wick's files and tools never read from the network or send anything anywhere. What the model reads is shared with whoever runs the model.

---

## Wick + Scheduled Triggers

Wick is a thinking partner, not a daemon — she fires when you invoke her, not on a timer. But Claude Code (and several other runtimes) ship with scheduling primitives that pair cleanly with Wick's memory system.

**The pattern:** use the host runtime's scheduler to re-invoke Wick at natural cadences, with a prompt that tells her which memory file to act on.

| Cadence | Example prompt | What Wick does |
|---|---|---|
| Weekly Monday 9am | *"Run `/review` on my predictions. Flag any past resolve date."* | Runs `wick-ledger due`, asks for outcomes on overdue items, and resolves them with the ledger program, which computes the Brier score. |
| End of each workday | *"Run `/reflect` on today's session. Update memory where substantive."* | Summarizes the day, offers memory updates with user consent gate. |
| Monthly first Sunday | *"Audit `memory/calibration.md`. Am I over- or under-confident by domain?"* | Groups resolved predictions by topic, reports calibration drift. |
| Before a known decision date | *"You logged a prediction resolving today. Time to assess."* | Opens the prediction, asks for the outcome, logs the Brier score. |

**How to wire it up:**
- **Claude Code:** its scheduling features (see its documentation) can run a prompt on a schedule.
- **Any runtime:** an OS scheduler (cron, Task Scheduler) that launches the tool with an initial prompt, for example `claude -p "..."`, works the same way. We have not tested other tools' schedulers.

Wick doesn't ship a scheduler. She doesn't need one — she just works with whatever the runtime already has. The memory file is the interface; the scheduler is just *when* she reads it.

---

## FAQ

**Do I need to fine-tune a model?**
No. Wick works immediately through CLAUDE.md alone. The training pairs are included for advanced users who want to fine-tune a local offline model. See TRAINING-GUIDE.md.

**Does it work in Cursor / Copilot / other IDEs?**
Claude Code is the primary target. Other tools read different files (see Portability); we have not tested them one by one.

**How is this different from a custom system prompt?**
The loaded file *is* a system prompt, and a short one. What comes with it: a memory folder with rules for reading and writing it, a ledger program that scores your forecasts, commands, and a test you can run on any change to the file. Whether its gates improve decisions, and whether its memory beats your tool's own, are measured below.

**Do I get seed predictions or example decisions shipped with the package?**
No. **Your predictions, your ledger, day one.** The memory files ship as empty templates, so nothing of ours biases your ledger. The one exception is `memory/instincts/`, which ships four example instincts (small behaviour rules) so the format is clear; delete them if you don't want them.

**Can I make Wick domain-specific?**
Yes. Use `/learn [topic]` to teach through conversation, edit `memory/domain-knowledge.md` directly, or add sections to `KNOWLEDGE.md`. See GROWING-WICK.md.

**What if Wick gets something wrong?**
Correct it. Tell Wick what was wrong and how it should be. When that holds for next time, Wick keeps it in `memory/log.md` in the same reply and tells you, and later sessions read it at the start. Say "drop it" if you don't want it kept. It is the only thing Wick writes down without asking first.

---

## Advanced: Fine-Tuning

If you want to run Wick offline on your own GPU, see **[TRAINING-GUIDE.md](TRAINING-GUIDE.md)**. The package includes 42 training pairs (26 in `wick-training.jsonl`, 16 in `wick-refusals.jsonl`) as a fine-tuning seed. No model fine-tuned on them has been evaluated.

---

## Version & License

**Version:** 3.3.0
**License:** [MIT](LICENSE) — fork it, modify it, run it commercially, build on it. That's the point.
**Trademarks:** "Wick" and "Agora Dynamics" are marks of Agora Dynamics LLC (see [`TRADEMARKS.md`](TRADEMARKS.md) — nominative use is fine, branding a confusingly-similar derivative is not).
**Training data:** Same MIT license. Fine-tune away — local, commercial, derivative, whatever suits you.

**Agora Dynamics LLC** | [agoradynamics.dev](https://agoradynamics.dev)
