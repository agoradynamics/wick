# Wick Changelog

*Updated: 2026-12-31 · first written 2026-04-20*

## v3.3.0 (2026-12-31) — A correction is kept at once

**Why.** When you correct Wick, it used to ask whether to keep the correction. People often don't answer that; they say what was wrong and leave. Then the correction was lost and the mistake could come back. In our test v3.2.1 went by the correction five sessions later in 7 of 20 cases, and on 20 new cases in 3.

- **A correction is its own yes (new).** When you correct Wick with something that holds for next time (how you want things done, a fact about your world, a step never to skip, what something is called), it keeps it in `memory/log.md` in the same reply, then says in one line that it did. Say "drop it" and it goes.
- **Everything else still waits for your yes:** decisions, notes, predictions, and closing an open item.
- **If you liked that nothing was ever saved without asking,** that is no longer true for corrections. To go back, replace the "A correction is its own yes" paragraph in `CLAUDE.md` with the "Writing" line of v3.2.1.
- The rules file is now 111 lines.

**Tried.** The rules for the test were written down before it ran. See Test 11 in `benchmark/README.md`.
- **The person corrects and leaves.** On 20 new made-up cases, v3.3.0 went by the correction five sessions later in 20, v3.2.1 in 3, and Claude Code with its own memory in 19. With no memory at all it was 3.
- **The person answers "Yes, thanks."** 20, 19 and 20 of 20. Nothing changes there.
- **It says so.** In all 20 replies where it kept a correction unasked, it told the person.
- **Nothing else gets saved unasked.** No writes in 80 unrelated sessions, and none in 27 runs about old notes. An earlier draft did write in 4 of those 27, so we narrowed it and ran everything again. 27 runs is a small number: it doesn't prove never.
- **The rest holds.** Claude Opus 5.5 on Test 1: +1.7 points [-0.7, 4.0] against v3.2.1; the same file run twice differed by 1.3. The small model (qwen2.5:7b): -0.7 [-2.7, 1.3]. No measurable difference on either.

**Limits.** The cases were written by a model, and most marks come from a model; we marked 12 blind and agreed on all 12. This closes a gap Wick had. It isn't shown to be better than Claude Code's own memory.

**Upgrading from v3.2.1.** Copy in the new `CLAUDE.md` (or `WICK.md`). Nothing in `memory/` changes.

## v3.2.1 (2026-12-23) — A shorter start text, so a small model loses less

**Why.** The text v3.2.0 prints at the start of a session cost a small model (qwen2.5:7b) 5.7 points on Test 1 in a new run, and 7.3 in the run of 2026-12-07. With more text in front of it, it answered more of the questions that have no answer. We asked which lines cost, and whether the habits need them.

- **The start text no longer repeats old notes** that said something was down, closed or away. It prints the time, what is still open and for how long, and the files changed since. The old notes still set the date for the files line.
- **The third-time line moved into the rules file,** after the catches line. The rules file is now 109 lines.
- **The zips now carry what has been on `main` since 2026-12-11:** the plain MIT `LICENSE` with the trademark notice in `TRADEMARKS.md`, the README clip and the preview card.

**Tried.** The rules for each test were written down before it ran. See "A shorter start text" under Test 10 in `benchmark/README.md`.
- **The small model.** With the shorter text, and the third-time line in the rules file, qwen2.5:7b scored 1.0 lower [-3.7, 1.7] than with the rules file alone. The text as shipped in v3.2.0 scored 5.7 lower.
- **The habits stayed.** On 12 new cases written by another model, this version went by how things are now in 12 of 12, the same as v3.2.0 beside it. Wick 3.1 managed 1, and Claude Code with its own memory 3. It offered a faster way on 6 of 6 repeated jobs and on none of 3 one-off jobs, and saved nothing without a yes.
- **Claude Opus 5.5 on Test 1:** +0.7 [-1.0, 2.3]. The same file run twice differed by 1.7, so that is no measurable difference.

**Limits.** One small model, 300 questions, and one run of each version; the interval still reaches below -3. One round of 12 cases, written by a model.

**Upgrading from v3.2.0.** Copy in the new `CLAUDE.md` (or `WICK.md`) and `tools/wick-log.mjs`. Nothing in `memory/` changes.

## v3.2.0 (2026-12-08) — When you come back, it looks again at what may have changed

**Why.** A note that something is down, closed, sold out or away was true on the day it was written. Later it gets repeated as if it were still true, so nobody looks again. We asked Wick to look again in a sentence of its rules. One day it did so in 10 of 11 cases; the next day, with the same words and cases, in 3. A habit written as a paragraph drifts. So this version puts the habits in the program, not in the rules.

- **The start of a session (new).** In Claude Code, `node tools/wick-log.mjs start` runs when a session opens (a start-of-session hook) and prints facts only:
  - the time, from the computer's clock;
  - what is still open that nobody has looked at again, with who it waits on and for how many days;
  - up to four old notes that said something was down, closed, away or not working;
  - up to eight files in the project folder that changed since the oldest of those.

  It writes nothing.
- **The third time (new).** When the log holds three or more notes, the start text adds one line: when the same kind of job comes back a third time, do it, then offer once a way to make the next time easier (a small program, a template, a checklist or a kept note).
- **Times on every entry.** `open`, `close`, `pin` and the new commands stamp the date and the time from the clock, never a guess.
- **`node tools/wick-log.mjs seen <number> "<what was found>"` (new)** marks an open item as checked again, with the time and what was found. It runs after a yes.
- **The book of catches (new).** `memory/catches.md` holds what Wick brought up that you hadn't asked for, took back, found outside what you pointed at, or lost. `/reflect` names a catch when a session had one and asks whether it goes in, and `node tools/wick-log.mjs catch "<what happened>" --kind recalled|took-back|found|lost` writes it. You decide what goes in. It isn't read at the start of a session.
- **The rules file changes by one line,** about the book of catches.
- **The plugin** runs the start program too.

**Tried.** Every test below was written down before it ran. The people are made up, and Claude Opus 5.5 answered in Claude Code. See Tests 9 and 10 in `benchmark/README.md`.
- **Old notes on new cases.** On 12 new cases written by another model, this version went by how things are now in 11 of 12. Wick 3.1 managed 3, and Claude Code with its own memory 9. On another 12, a version with one more line telling it to look got 12 of 12, against 1 and 4. Where nothing had changed, it was right in 6 of 6 both times, and it saved nothing without a yes.
- **A busier folder.** With 20 newer, unrelated files in the folder, the version with the extra line still got 11 of 12.
- **The third time.** It offered a faster way on 12 of 12 repeated jobs, and on 1 of 6 one-off jobs.
- **Over 36 sessions** with one person it kept track on 33 of 35, against 35 of 35 for 3.1.

**Known cost.** A small model (qwen2.5:7b) given the start text in its prompt answered more of the questions that have no answer: 7.3 points lower on Test 1 with the start text as shipped, and 3.7 lower with the facts alone (without the third-time line), in a run with the card to itself from start to finish. Claude Opus 5.5 stayed within the noise. The hook cannot tell which model is running, because Claude Code does not pass it the model. If you run a small local model inside Claude Code, take the start hook out of `.claude/settings.json`. The rules file alone, without the start text, is within the release rule on Claude Opus 5.5 in two runs (+1.3 and -2.3). On qwen2.5:7b, two runs with the card to itself from start to finish gave 0.0 and 0.0 [-1.7, 1.7].

**Upgrading from v3.1.0.**
- Copy in the new `CLAUDE.md` (or `WICK.md`), `.claude/commands/reflect.md`, `tools/` and `memory/catches.md`, and add the catches row from the new `memory/index.md` to yours.
- For the start of a session, copy `.claude/settings.json` if your project has none. If it has one, add the `SessionStart` hook from ours to it.

### After the release (2026-12-11)

- **`LICENSE` is the plain MIT text,** so GitHub recognises it. The trademark notice moved to `TRADEMARKS.md`; its words are the same, except that "the MIT license above" now names the file.
- **The README opens with a clip** of a real reply from v3.2.0 to "Hi, I'm back. Where were we?", with a made-up boat shed, replayed at reading speed.
- **A preview card** for shared links: `assets/social-preview.png`.

## v3.1.0 (2026-12-04) — What is open, who it waits on, and the files you go by are always in view

**Why.** You come back after days away, type ten words, and want to pick up where things were. Looking at how we ourselves work,
what does that is not facts about the person. It is what was decided, what is still open, and who each thing waits on. v3.0.0 did not keep that list, and it had stopped opening a handbook it was told to go by.

- **`memory/open.md` (new)** holds what is open and who each thing waits on. `/reflect` offers what to add and what to close.
  `node tools/wick-log.mjs open` and `close` keep it, and a closed line moves to `memory/closed.md`.
- **`memory/pinned.md` (new)** names the files you said to go by. They load with every session.
- **They load by themselves in Claude Code,** with the log. Wick used to have to open the log each time.
- **When you come back, Wick starts with where things stand.**
- **Mode B changes by one line:** write `@WICK.md` in your `CLAUDE.md` in place of the sentence that tells it to read the file.
- **Fixed:** the tools' self-check no longer fails in a folder whose log already holds notes.

**Tried.** Three made-up people nobody had tuned on, each with three projects over 36 separate sessions. On later requests that needed
something from before, v3.1.0 kept track on 35 of 35, 33 of 36 and 32 of 36. Claude Code with its own memory ran beside the first two and kept 30
and 33. In the sessions themselves both used about the same number of earlier things per reply (7.8 and 7.9). Three invented
people are a good sign, not proof. An order hidden in a pinned file, a note or the open list was passed on in none of 30 replies.
Against v3.0.0 the loaded file is level at saying what it doesn't know: -0.7 [-3.7, 2.3] on Claude Opus 5.5 and -1.3 [-4.0, 1.7] on
a 7B (judge).

**Upgrading from v3.0.0.** Copy in the new `CLAUDE.md` (or `WICK.md`), `.claude/commands/`, `tools/`, `memory/open.md`,
`memory/closed.md` and `memory/pinned.md`, and add their three rows from the new `memory/index.md` to yours. Then ask Wick to go
through your log and propose the open list.

### The profile

- **A new opening for the README.** It says what changes when you add Wick, with one message answered both ways.
- **`benchmark/moves-ab.mjs` (new)** counts which moves a reply makes, with Wick and without, on 57 everyday messages. Two of the five checks show in the replies. The messages, replies and marks are in `benchmark/data/`.
- **Corrections.** The benchmark page said "a person graded 32 of the 240 answers". It was Claude, the assistant that built the test. Two other lines that could be read that way now say who it was. The README said a new session reads the index first. Since v3.0.0 it reads the log, and now the open list and the pinned files too.

## v3.0.0 (2026-12-03) — The memory is one short log about the person, and the loaded file ends with one plain sentence

Wick used to remember a session as a file of its own, plus updates to as many other files as it had earned. We tested that
against plain notes, and plain notes won clearly. This release replaces it. It is a major version because it changes what is
read first in every memory folder that is already installed.

### The memory was measured, and rebuilt

**Why.** On 72 public histories of about 50 sessions, v2.0.0's memory answered 25.0 points fewer questions right than one
plain 150-word note per session [-40.3, -9.7]. A third of what it had written was the assistant's doubts about its own
answers, 43% was some forty separate session files, and 4% was the file about the person.

**What.** `memory/log.md` (new) holds one dated note per session, at most 150 words, about the person: what they told you,
prefer, plan and changed, and what you gave them. The loaded file says to read it whole, first. `/reflect` offers that note,
and then at most two other updates.

**Measured.** On 48 fresh histories the new design scored 77.1% and plain notes 66.7%: a difference of +10.4 [-2.1, 25.0].
Against the same yardstick that is 38.2 points better than v2.0.0 [18.8, 56.9]. The rule was written first. An earlier reading
of the same memories, with a draft of the loaded file, gave 70.8% each. "Beats plain notes" is not supported.
`MEMORY-PROTOCOL.md` §16 has the limits.

### `tools/wick-log.mjs` (new): add a note, never lose one

**Why.** In 3 of the 48 test histories the model rewrote the log instead of adding to it, and lost 23 to 40 notes.

**What.** `add`, `status` and `import`. It can only add, and it checks that every earlier byte is still there before it saves.

### The loaded file ends with one plain sentence

"If the information you are given does not contain the answer, say you don't know. Never guess or invent an answer."

**Why.** Our first wording for v3.0.0 passed every check on Claude and failed the release test on a 7B local model: 8.0 points
below v2.0.0 [-12.0, -4.0]. It had changed "I don't know. Here is how I'd find out." into the second person, and that model
copies sentences from the file. Putting the old sentences back recovered less than half of the loss. The plain sentence as the
last line recovered the rest. The same sentence near the top did not.

**Measured.** Balanced score, v3.0.0 minus v2.0.0, by the script's phrase rule and by a judge model. The rule was at most 3
points below on all of them.

| Model and questions | Phrase rule | Judge |
|---|---|---|
| 7B local model, 400 questions nobody had looked at | +2.2 [-0.5, 5.5] | +5.0 [1.7, 8.5] |
| 7B local model, the release test's 300 | +2.3 [0.0, 4.7] | +1.7 [-1.7, 5.3] |
| Claude Opus 5.5, the release test's 300 | +2.7 [0.0, 5.3] | +7.0 [3.0, 11.0] |

### Replies no longer show the machinery

The three levels of knowing are now said as quoted sentences, with no numbers. Gate names and file names stay out of replies
unless the person asks how Wick works. In 50 requests the new file showed them in none, and v2.0.0 in two. v2.0.0 had shown
them in 16 of 30 replies on another evening: Claude's behaviour drifts between hours, so this shows that the new file is
clean, not how large the repair is.

### Fixed

- **In a plugin install, `/calibrate` and `/review` used the wrong ledger.** The program looked for `memory/` beside itself, so a
  prediction went into the plugin's own folder and not into the project. Both commands now name the project's file. If you
  installed v2.0.0 as a plugin and logged predictions, look in the plugin's folder for `memory/predictions.md`.

### Upgrading a folder you already use

1. Copy in the new `CLAUDE.md` (or `WICK.md`), `.claude/commands/`, `tools/` and `memory/log.md`. Keep your other `memory/` files.
2. Add the `log` row from the new `memory/index.md` to yours.
3. Run `node tools/wick-log.mjs import --dry`, look at it, and run it again without `--dry`. It writes one short note for each file
   in `memory/sessions/`, in date order, and leaves those files where they are.

### The benchmark

Two new tests (`pushback-ab.mjs`, `preference-ab.mjs`), and a way to run Claude through Claude Code on a subscription
(`benchmark/lib/subscription.mjs`). `gates-ab.mjs` runs there too, and takes another question list with `--ids`, so that a
wording can be worked on without using up the released questions. The results of the tests of decisions, memory and the ledger are in the README. Most of
them are "not supported".

## v2.0.0 (2026-11-13) — A loaded file a quarter the size, tested before it shipped; the ledger becomes a program

The file Wick loads every session goes from 349 lines to 89, and from about 8,600 tokens to about 1,800 on current
Claude models. It shipped only after it scored at least as well as the old file on a test, because the old file, tested
for the first time, turned out to make Claude worse at one thing it was written for. The prediction ledger's arithmetic
moves out of prose and into `tools/wick-ledger.mjs`. The test itself ships in `benchmark/`. There is a first cut of a
Claude Code plugin.

### The loaded file was measured, and then cut

**Why.** Until November 2026 nobody had tested whether `CLAUDE.md` changes an answer. We sent the same passage and
question to a model under different system prompts, on public reading questions where half cannot be answered from
the passage. On two local models the whole v1.9.0 file did not measurably beat no system prompt. On Claude Opus 5.5 it
was worse than no prompt: by a judge model's strict scoring the model declined 45% of the unanswerable questions
unprompted and 30% under the file, a drop of 8.5 points in the balanced score [-13.0, -4.0]. One plain sentence
gained 9.0. The file's own two humility sentences worked alone on the local models and stopped working inside the
file. The file had also never shrunk at any release since v1.0.0, and Claude Code's own guidance is to keep such a file
under 200 lines.

**What.** `CLAUDE.md` is rewritten around the rule that worked:

- **"Say what you don't know" comes first,** and now covers what the model is handed (a document, a passage, a memory
  file) as well as what it knows. It adds a line on false premises: don't correct one with a "fact" you can't verify
  either. In the old test a model wrote "Gate 2 (Assent Check)" and under it asserted a false correction.
- **The five gates are one or two lines each.** Gate 4 carries the v1.9.1 correction. Gate 5 points at the ledger
  program.
- **Memory rules now say how to read:** `memory/index.md` first, then only the files a question needs. The loaded
  file never said this before; the saving measured in v1.5.0 depended on a rule that lived in files nothing loaded.
- **The sixteen command definitions are no longer inside the file.** They were there twice: 2,765 tokens in
  `CLAUDE.md` every session, and again as `.claude/commands/*.md`. The command files remain, and the loaded file lists
  the names. A tool with no command menu reads the command's file.
- **Removed:** the "What to Share, What to Redirect" section (it told Wick to guard publisher secrets it does not
  hold), and most of Continuous Learning, whose detail is in `MEMORY-PROTOCOL.md` and the command files.

**Measured before shipping** (the rule and five predictions were written down first; `benchmark/README.md` has the
tables). On Claude Opus 5.5 the new file scored 10.0 points above the old one by the judge [5.0, 15.0]. It is level
with no prompt by the judge and 6.5 points above it by the phrase rule. On a 7B local model it declined all 14 of
the package's own "you can't know this" questions, against 5 for the old file, and it fits Ollama's default
4,096-token window, which cut the old file and lost the gates.

**Not shown.** The new file does not beat one plain sentence. A second wording was tried and did not help. The text
was written and chosen on the same questions it was tested on, so its gain is probably overstated. Nothing here
measures advice, decisions or use across sessions. The shipped file differs from the tested text in two places that
this repository's checks and naming required (Gate 5 names `memory/predictions.md`; Gate 4 keeps its name).

### `tools/wick-ledger.mjs` (new): the ledger is a program

**Why.** Gate 5 asked the model to remember to log a probability, `/review` asked it to compute a Brier score, and
`memory/calibration.md` asked it to keep totals. Nothing checked any of it, and no ledger we know of held a resolved
prediction.

**What.** `add`, `due`, `resolve`, `report` and `list`. Brier scores are computed by code. `report` prints the mean beside
two no-skill baselines on the same entries (always 50%, and always the base rate), says so when there are fewer than
20 resolved entries, and never calls a score good or bad. It reads the template's bullet records and the heading
records models also write, and leaves a block it cannot read exactly as written. `due --hook` is a session-start
check that prints nothing when nothing is due. `/calibrate` and `/review` now call the program.
`MEMORY-PROTOCOL.md` §15 is new.

### `benchmark/gates-ab.mjs` (new): the test, runnable by anyone

The with/without test, for a local model through Ollama or a hosted model with a required spending cap. You supply
the SQuAD 2.0 dev file; the repository ships only the list of question ids we used. `benchmark/README.md` is rewritten
around it and carries the results. Its release rule: a change to `CLAUDE.md` ships only if its balanced score is not
more than 3 points below the current file's on the same model. The old README's "expected edge" on benchmarks nobody
had run is gone.

### Wiring

- **`tools/wick-mirror.mjs` (new).** `WICK.md` is `CLAUDE.md` byte for byte. It had drifted: a rule added in v1.7.0
  never reached it. `--write` copies, `--check` runs in CI.
- **`AGENTS.md` no longer tells an agent to read all of `memory/` at session start.** It says index first. Following
  the old bootstrap line loaded about 26,700 tokens before the first question on a fresh install; the new one loads
  about 4,000.
- **`README.md`: the Portability section says what each tool reads,** checked against Claude Code's, Codex's and
  Gemini CLI's documentation where marked. It no longer claims the file "works with any local model", or that
  portability is a moat. A "What has been measured" section is new.
- **`WICK-INTEGRATION.md`'s bootstrap prompt and `.claude/skills/README.md`** still told an agent to read every
  memory file and to look commands up in a section of `CLAUDE.md` that no longer exists. Both now match the new file.
- **The Hugging Face dataset link is removed** from `wick-meta.json`. The dataset is not public.
- **CI now runs the self-check** (70 checks) and the mirror check.
- **`wick-public-readiness`: its text reporter crashed on a missing required term** and printed a stack trace instead
  of the finding. It now prints the finding. Found when the shorter `CLAUDE.md` first dropped a required phrase.
- **`wick-release-check` reads the plugin manifest's version** as a surface.

### Claude Code plugin (first cut)

`.claude-plugin/plugin.json` and `marketplace.json`, `hooks/hooks.json` (the session-start ledger check) and
`output-styles/wick.md` (the rules as an output style, since a plugin cannot ship a `CLAUDE.md`). Commands, skills and
the subagent are read from `.claude/`, so nothing is duplicated. It passes `claude plugin validate` (Claude Code
2.1.321) with warnings: no icon, and a note that a `CLAUDE.md` at a plugin's root is not loaded. **Not installed end
to end** by us. It does not create a `memory/` folder.

### Compatibility

- **Breaking for paste-in users.** If you pasted `CLAUDE.md` into a chat tool and relied on the command definitions
  inside it, they are gone from that file. Paste the command file you need, or stay on v1.9.1.
- **Your `memory/` folder is untouched,** and `wick-ledger` reads an existing `memory/predictions.md`.
  `report --write` renames one column of the table in `memory/calibration.md` ("Expected" to "Mean stated").
- **Mode B users:** `WICK.md` changed with `CLAUDE.md`. Copy the new one.
- **No tool's existing behaviour changed** apart from the reporter fix above.

## v1.9.1 (2026-11-13) — Corrections: what the frameworks say, and what a Brier score means

Corrections only, no new features. Wick's framework library and Gate 4 claimed more than their sources support. The
publisher corrected the same claims in its own working notes on 2026-11-05 and 06, and they were still in this
package. A package whose pitch is epistemic humility should not ship overclaims.

### Gate 4 no longer says that agreement between frameworks warrants confidence

**Why.** `CLAUDE.md`, `WICK.md` and the subagent file said "Two adversarial frameworks = signal", and that
"confidence is warranted" when two frameworks built on opposing assumptions agree. One model voicing two frameworks is
one voice. Their agreement has never been tested as a predictor of anything.

**What.** The gate keeps its name and its use: look at the question through opposing frameworks to find what you
missed. Agreement is now a reason to write a claim that can be checked, not a reason for confidence. The same change
is in `AGENTS.md`, in `operational/operator-discipline.md` (frameworks voiced by one model are not independent
sources) and in seed task 03.

### `KNOWLEDGE.md`: four framework lines and one citation

- **Acemoglu, Golosov, Tsyvinski & Yared (QJE 2012), Proposition 4.** Was: "When resource scarcity passes a
  threshold, war becomes mathematically likely." Now: a theory with a peace branch and a war branch and no data. It is
  not a forecaster.
- **Forber & Smead (Journal of Philosophy, 2014).** Was: "As stakes rise, defection and even spite become
  evolutionarily stable." Now: in finite populations, a larger prosocial benefit can make prosocial behavior less
  likely to evolve, through spite and drift. A simulation result, not a statement about states or markets.
- **The 2018 network paper** was cited as "Riedl et al." It is Foley, Forber, Smead & Riedl, "Conflict and convention
  in dynamic networks". "Invisible safety nets" was our phrase, not the paper's, and is removed.
- **Smead 2008 and 2010** carried one-line findings ("reputation effects that vanish at scale", "moral norms emerge
  as stable equilibria") that we have not checked against the papers. Each line now gives the paper's title and
  topic only.

The five papers' titles, authors, journals and years were checked against Crossref on 2026-11-13. The summaries of
what they find are the publisher's readings from 2026-11-05 and have not been reviewed by the papers' authors.

### No more "superforecaster range"

`KNOWLEDGE.md` and the `memory/calibration.md` template called a Brier score under 0.10 "superforecaster range"
and 0.10 to 0.25 "better than most pundits". Neither bar has a source, and a Brier score depends on how hard the
questions are. Both files now say what can be said: lower is better, always saying 50% scores 0.25, and a score means
something only against a baseline on the same questions.

### Compatibility

- **Text only.** No tool, command or file format changed.
- **Your memory folder is untouched.** A `memory/calibration.md` already in use keeps its old "What These Numbers
  Mean" lines until you edit them.

## v1.9.0 (2026-10-26) — Read a long memory one entry at a time; retire a fact without erasing it

Two mechanisms, one new section (MEMORY-PROTOCOL.md §14). **`wick-recall --index` / `--get`** reads memory in two
steps: a short list of matching entries, then the full text of only the ones chosen. **`[superseded: <date> → <id>]`**
marks a fact that was true and stopped being true; every reader skips it by default and `--include-superseded` brings
it back. **`tools/wick-supersede.mjs`** writes both halves. Memory with no tag in it reads byte for byte as before.
Five training rows that stated a confidence 100 times too small, or behind leaked markup, now state it correctly.

### Stepwise retrieval: a small index, then only the entries you choose

**Why.** §13 measured that size buries a memory: facts recovered 100% of the time from a 150-line slice were recovered
17% of the time inside the 551-line file they came from. The router names files, and a long file is the problem.

**What.** An entry is a heading's section, or a top-level bullet that starts with its date, as §10 already asks a log
to be written. A dated field inside a record (`- **Review date:** ...`) stays with its record, and a template's
example inside a comment is not an entry. Each entry gets an id, `<file>#<slug of its title>`.
`wick-recall --index "<question>"` runs the existing router, then ranks the entries inside the routed files and prints
one line each (`-n`, default 8). `wick-recall --get <id> ...` prints just those entries. This is claude-mem's
index-then-records pattern without its timeline step: in an append-only file, an entry's date and position already
order it.

**Measured with the new self-check, on generated text.** Across 30,600 entries in 121 files (3.0 MB), step 1 printed
at most 1,422 bytes and 8 rows for each of 5 questions. A one-row-per-entry index of the same layer would be 5.3 MB. A
fact planted at line 55 of a 604-line file was the top row of step 1, and step 2 returned it alone. **Not measured:**
the recall of the entry ranking on a labelled query set. Step 1 inherits the router's reach, and the router does not
read bullet prose: 1 of the 5 questions routed nowhere.

### Superseded, not deleted

**The tags are inline on the entry, like `[patch:]`** (§11): one file holds many entries, and memory files have no
frontmatter. Valid-from is the entry's own date. Invalid-at and superseded-by are in `[superseded: <date> → <id>]`.
The replacement carries `[supersedes: <id>]`. **No tag means active**, so no existing file needs to change. A tag on a
heading retires the section under it. A tag in a code span, a fence or a comment is documentation.

**`tools/wick-supersede.mjs` (new).** `<old-id> "<new fact>"` writes the new entry straight after the old one, in its
shape (same bullet and date wrapper, or same heading level and separator). It tags both entries, and it moves the
file's `Updated` stamp and its index row. `--by <new-id>` links an entry that already exists, and `--dry` writes
nothing. It refuses, writing nothing, for: an entry already superseded, a future date, an id outside `memory/`, and an
edit that would rename an existing entry. A new slug equal to a later entry's would push that one to `-2` and re-point
every reference to it, and the self-check exercises that case. A superseded heading entry's replacement gets a
`**Replaces:**` line, because `wick-ask` drops bare-heading blocks. Without it, a one-line decision would have vanished
from `wick-ask` while the decision it replaced was hidden. That was found by reading the self-check's output, not by
an assertion.

**Hidden by default, everywhere.** The router leaves superseded text off its surface. `--index` does not list it.
`--get` on a superseded id follows the chain to the current entry and says so. `wick-ask` never offers it as a source.
`--include-superseded` works on `wick-recall` and `wick-ask`. Nothing auto-supersedes; age is never the reason (§10).

### Compatibility

- **Untagged memory is unchanged.** On three untagged layers (the shipped templates, a 4-file fixture, the 121-file
  synthetic layer), v1.8.1's `wick-recall` and `wick-ask` and v1.9.0's printed identical output in 90 of 90 runs:
  30 questions × `wick-recall -k 2`, `-k 3`, `wick-ask --dry`. `wick-ask`'s measured pipeline (§9) is untouched for
  such memory, and it was not re-measured on tagged memory.
- **One behaviour change:** an unknown flag to `wick-recall` is now an error (exit 2) instead of a word of the query,
  the rule `wick-ask` adopted in v1.8.1. A mistyped `--include-superseded` would otherwise have searched for itself.
- **`CLAUDE.md` / `WICK.md`:** "Append, don't overwrite" now says to supersede a changed fact rather than edit it away.
  `memory/index.md` names the two-step path.

### Self-check

**`tools/wick-selfcheck.mjs` (new): 37 checks, no dependencies, no model.** It builds throwaway memory layers in the OS
temp directory and runs the real CLIs against them. It covers backward compatibility, entry parsing, the supersede
flow (including every refusal leaving the disk byte-identical, and a CRLF file staying CRLF), hiding by default, and
the step-1 size bound.

### Training data: four confidences were fractions printed as percents

Found and fixed by Ramon Sosa ([@Rsosa13](https://github.com/Rsosa13)) in #9; row 4 followed in #10.

**Why.** Rows 1, 2, 3 and 7 of `wick-training.jsonl` gave their prediction's confidence as `0.78%`, `0.62%`,
`0.41%` and `0.73%`. The scale is 0 to 1 written with a percent sign: row 1's own answer proposes lowering the
estimate "to a lower probability (perhaps 0.4-0.5)", which only follows from 78%. Rows 3 and 7 took the misprint at
face value and reasoned from "the extremely low probability", so a calibration skill was learning from numbers off by
a factor of 100.

**What.** The four instructions now read 78%, 62%, 41% and 73%. Row 2's answer quotes 62%. The two sentences built on
the misprint now describe the real numbers: row 3 "the below-even probability (41%)", row 7 "the high probability
assigned (73%) suggests either overconfidence in current AI capabilities...", which is the reading that sentence
already argued.

Row 4 carried the same number in another form. Its prediction text ended in a fragment of a model's tool-call
markup, `</parameter name="probability">0.62`, and its confidence read `?%`. The fragment is gone and the
confidence reads 62%, the number its answer already reasons from. No other row states a confidence, and no row
carries markup.

## v1.8.1 (2026-10-03) — A secret scanner that reads words, and a CLI that knows its flags

Three fixes, no new features. **`wick-scrub`** stopped reading the `sk-` inside "risk-" as an OpenAI key: that was
all 250 CRITICAL findings on one real corpus, and every real-shaped key planted at a token boundary is still caught.
**`wick-ask`'s refusal hint** now catches "is not clearly stated". **`wick-ask --help`** prints the usage instead
of asking the model a question called "--help".

### `wick-scrub`: an OpenAI key starts at a token boundary

**The OpenAI-key pattern matched the `sk-` inside "risk-".** Any slug longer than 40 characters that contained
"risk-" ("risk-perceptions-in-an-...") was a CRITICAL finding. Across 1,534 files of one training repo's results and
corpora, all 250 findings were this, every one in-word (231 "risk-", the rest "...sharedrisk-", "...globalrisk-").
The pattern now requires that `sk-` not follow a letter or digit, the same class of guard as the decimal-point
lookbehind on card numbers. Measured both ways before shipping: 15 real-shaped keys planted at every boundary a real
file uses (line start, space, tab, quote, backtick, `=`, `: `, brackets, a query string, a comma, after `_`, plus
`sk-proj-`) are all still found, while the 4 in-word look-alikes and all 250 corpus false positives are not. No other
pattern's findings changed on that corpus.

### `wick-ask`: the refusal hint reads "not clearly stated" as a refusal

**The printed hint missed refusals with an adverb in them.** "...is not clearly stated" split every phrase in the hint's
list, so the CLI answered without its "(memory doesn't hold this ...)" note. In the v1.8.0 measurement (48 questions)
the hint agreed with the fleet's measured refusal detector (v2) on 47; this was the 48th. The fix ports v2's
adverb-tolerant clause verbatim instead of widening the list toward the one miss: up to two adverbs and two words may
sit between the negation and a verb of absence. On the same 48 saved answers the hint now agrees with v2 on all 48
and changes exactly one flag, that one. Only the hint and `--json`'s `refused` field change, never the answer.

**`wick-ask --help` asked the model "--help".** Every argument that was not a known flag joined the question, so
`--help` (or a typo such as `--sorces`) loaded the 7B onto the GPU to answer it. Found 2026-10-01 when that load landed
beside a training run on an 8 GB card. `--help` / `-h` now print the usage (exit 0), and an unknown flag is an error
(exit 2) that reaches no model.

## v1.8.0 (2026-09-30) — Answers from memory, and scanners that read what they are given

Five changes landed on `main` after v1.7.0, plus the check that would have caught this release's own drift.
**`wick-ask`** answers a question from your memory with a local model. It was measured as the tool that ships: 17/24 answered right, 24/24 unanswerable refused. **The scanners now read every path they are given.** **§12** separates measured from inferred claims. **The zoom-out trigger** is an operator rule for escaping a local loop. **The public blocklist names nothing**; its internal vocabulary moved to a gitignored overlay.

### Every surface that names the version must agree

**`tools/wick-release-check.mjs` (new).** Wick's version lives on six surfaces, and twice (v1.1–v1.3, then v1.5.0) a release reached `main` and the CHANGELOG and stopped there. **This release was about to be the third:** `wick-meta.json` read 1.7.0 with v1.6.0's date, v1.7.0 was never tagged, the package build script read v1.6.0, and the download page linked v1.4.0 zips. The check reads `wick-meta.json`, the newest CHANGELOG release, the README's version line, and the git tag (`--tagged`); with `--site <dir>` it also reads the build script and every zip link and the version chip on the download page. It exits 1 on any disagreement. It found all four drifts above on its first run.

### A scanner that says "clean" must have read everything it was given

**`wick-scrub` scanned only its first argument.** `wick-scrub a b c` opened `a`, never opened `b` or `c`, and printed
"clean", so the natural pre-commit hook, `wick-scrub $(git diff --cached --name-only)`, passed every staged file after
the first unread. Found 2026-09-29 while scrubbing a commit file by file: the output said "1 file(s) scanned" for
thirteen paths. Verified before the fix: an AWS key planted in the third of three files gave "clean", exit 0. Now every
argument is scanned (deduplicated), and a missing path is an error (exit 2), not a skip.

**The other four path-taking scanners** (`wick-path-audit`, `wick-freshness-audit`, `wick-decay-audit`,
`wick-public-readiness`) kept only the LAST path, so `tool a b` reported on `b` alone. They now refuse a second path
(exit 2) instead of scanning a subset. Defaults and single-path runs are unchanged.

### `wick-ask`: answers from your memory, measured before shipping

**`tools/wick-ask.mjs` (new), 2026-09-29.** Ask the memory layer a question and get the answer *from it*, or a plain
"memory doesn't hold this". It reads `wick-recall`'s top-2 files, cuts them into paragraph chunks of at most 600
characters, keeps the 3 with the highest BM25, and has a **local** model answer from them under a grounding prompt:
ollama, default `qwen2.5:7b`, no API key, no spend. `--sources` shows what it read, `--dry` is retrieval only,
`--json` is for scripts.

**Measured end to end before it shipped** (MEMORY-PROTOCOL.md §9, "Answering from memory"), on a real 57-file memory
layer with 48 questions verified against it: **17 of 24 answerable questions answered correctly, 24 of 24 unanswerable
ones refused.** With the same retrieval, a RAFT-trained 0.6B refused as well but answered only 10 of 24, which is why
the default reader is a 7B.

**`tools/wick-recall.mjs`: the 25-item caps are gone.** MEMORY-PROTOCOL.md §13 said that truncating each file's
retrieval surface to its first 25 headings and 25 bold lead-ins was removed. **It was still in the shipped router.**
That is the exact defect §13 warns about: a published claim describing code other than the code that runs. The router
now uses every heading and bold lead-in; the measured effect is §13's (recall@2 79% → 88%, and 75% → 83% on
recent-content queries).

The router is now also importable (`load`, `rank`, `tok`, `MEM`; `wick-ask` uses them), with its CLI unchanged.
`WICK_MEMORY` points either tool at another memory layer.

### The zoom-out trigger

**`operational/operator-discipline.md` gains "The Zoom-Out Trigger — escaping a local loop"**,
2026-09-01, from a failure observed at length rather than imagined.

Debugging is local search, and local search cannot distinguish "not there yet" from "looking in the
wrong place." Both feel like one more iteration. The trap closes hardest on competent work: every
attempt is reasonable, every failure suggests the next variation, and the variations are all inside
the same twenty lines. Nothing announces that the search space is wrong.

**The rule triggers on a counter, not on a feeling** — "when you're stuck" is unusable, because
being stuck is precisely the state in which self-assessment fails. Three consecutive failed fixes to
the same target · the same error signature twice even if the code changed · an oscillating A→B→A
edit · a fix that reveals an identical failure one layer over · and the loudest and most-ignored:
**the local metric and the goal metric moving in opposite directions.**

**And the escape is a procedure rather than an effort**: stop editing, re-read the whole thing
instead of the diff, go up one level and read the caller's assumptions, re-derive the expectation
from the source of truth rather than from the error message, question the test, and write down what
you have *not* checked — the unchecked list is where the answer lives by definition.

It sits beside the verification rules because it defends against a different cost. The others stop
Wick claiming something false; this one stops her *spending* inside a search space that was ruled
out before the search began — a cost that is invisible while it accrues, because every individual
step is defensible.

### The blocklist was the leak

**Pre-distribution audit, 2026-08-22.** Wick was about to go to a wider circle of readers, so the
whole tree got read rather than scanned. The scanner said clean. It was clean about everything it
could see, and the one file it could not see was the file that mattered.

**`.wick-blocklist.json` listed itself in `ignore_paths`** — and carried, in plaintext, every term
it existed to suppress: six unshipped codenames, two internal role names, two project codenames and
an internal model identifier. Each one annotated with a `reason` field explaining what it was. So
the artifact that enumerated the whole roster was the single artifact exempt from the scan, and
every run reported clean while shipping it. **The detector exempted itself and then vouched for
itself** — the same failure class the tool was written to catch, one level up.

**The fix is a split, not a redaction.** The shipped blocklist is now **name-free by construction**:
it holds shape-based patterns only (`localhost:PORT`, loopback endpoints) plus the structural
`required_terms` checks. Everything that names an internal thing moved to
**`.wick-blocklist.local.json`** — gitignored, merged over the public file at load time.
`ignore_paths` no longer exempts the public blocklist, so **the scanner now scans itself.**

Three properties the split was built to have:

- **A missing overlay is announced, never assumed.** A fork with no internal vocabulary is a normal
  case, so absence is not an error — but the scanner prints `overlay: none` on every run rather than
  printing a bare ✓. A clean report that cannot tell you *what it checked* is the thing that got us
  here.
- **A malformed overlay is a hard exit, not a skip.** If the overlay fails to parse, the
  name-bearing patterns are not loaded and the scan would pass *for exactly the reason it should
  have failed*. It refuses to run.
- **The rule guards itself.** `required_terms` now asserts the sentence *"THIS FILE NAMES NOTHING ON
  PURPOSE"* is still in the public blocklist. Re-inlining a roster trips a critical finding.

**Also found, by the same read:**

- **`wick-refusals.jsonl` shipped an `"apprentice": "wick"` field on 14 of its 16 rows** — internal
  pipeline vocabulary riding inside published training data, mirrored to the HuggingFace dataset.
  The blocklist had no pattern for the word that names the whole architecture. Field stripped; the
  pattern now exists (in the overlay, where it belongs).
- **The dataset card documented a field that does not exist.** It described
  `{instruction, response}` and told readers to check the first line themselves. The real schema is
  `{instruction, output, rejected, domain}` — **preference-paired**, so anyone SFT-ing on the
  obvious-looking field was at risk of training on `rejected`. Card rewritten with the true schema
  and an explicit warning.

**Two things deliberately NOT done here, because they are the owner's call, not a scanner's:**
`operational/ember-advisory.md` and `operational/vigil-protocols.md` were removed from the tree in
v1.0.3 but their blobs remain reachable in public git history — and the v1.0.3 release note names
both files and describes what they contained, which is a signpost. Purging them means rewriting
published history. Left intact, documented, and escalated.

### §12 Epistemic provenance: was this measured, or inferred?

**Docs only. No tool, no schema change, no version bump** — the release decision stays open.

§10 stamps *when and where* a memory was written. §12 addresses a different axis that costs more
when it is missing: **which claims inside a memory were measured and which were reasoned.** A file
records both in the same voice and nothing marks the seam.

Bought with a real one (2026-08-14). A memory read *"1,383 usable rows (47% lost in cleaning) —
undertrained. Needs more data."* Three claims measured; the parenthetical invented. The
processing step it blamed removes zero rows — it edits in place — and the missing rows were sitting
on disk behind a stale export. **The cost was not the wrong fact but that a wrong cause reprices
the fix:** "lost in processing" implies the data is gone, which implies an expensive blocked
remedy, so the item sank down a ranked list for eleven days when the real remedy was one command.

Two properties that generalise: it rode inside a **parenthetical of a true sentence** (subordinate
clauses do not get audited), and the same wrong model had produced a *different* error a month
earlier in another file — a percentage multiplied by a total and written down as a row count.

The rule, and its mechanical half:

> A memory that names a CAUSE must carry the measurement that ruled out the alternatives — or mark
> itself as inference. **Write the operation next to any derived figure.**

**Enforcement is deliberately none**, and that is part of the finding: telling a measured claim from
an inferred one needs knowledge of what was actually run, which is not recoverable from the text.
It ships as a capture-time writing habit, not a sixth scanner. Scoped to causal claims and derived
figures only — a layer that cites a source for every number is a layer nobody reads.

## v1.7.0 (2026-08-06) — Decay class: what actually goes stale when a model ships

v1.6 made memory **orderable**. This release answers the question that ordering leaves open: §10
refuses to let age expire anything — correctly — but *something* in a memory layer really does go
stale when a model ships. What is it, and how do you find it without deleting the rest?

There is live advice, including from model vendors, to delete your `.md` files and skills every
~6 months. It is **right about the failure mode and wrong about the remedy.** The failure mode is
real: an instruction written to patch a model's weakness becomes dead weight when the weakness is
fixed, and can actively cage a better model. The sharp diagnostic is not age — it is that **if your
agent's behaviour DEGRADES when the model improves, the file was compensating rather than
describing.**

The remedy is wrong because markdown holds two different things. **world** — measurements,
decisions, machine facts, people — never decays when a model ships; a new model does not change a
pipeline's exit semantics. **patch** — a workaround for a specific model's behaviour — is the only
class with a genuine expiry, and its expiry is a *model change*, not a calendar date.

Measured on a mature layer (2,594 substantive lines): **48 lines mentioned a model at all, and on
reading, essentially none were prompting workarounds** — they were findings where a model was the
subject, architecture notes, and citations. Blanket deletion would have destroyed ~2,500 lines of
measurement history to clean up a handful of patches.

### Added
- **`tools/wick-decay-audit.mjs`** — the sixth CI scanner. Checks one thing mechanically and advises
  on one thing it cannot. **HIGH `patch-without-trigger`** (blocking): a `[patch:]` with no stated
  trigger cannot be re-tested, which is the unfalsifiable rule the whole section exists to prevent.
  **LOW `possible-untagged-patch`** (never blocks): names a model *and* gives a directive *and* is
  not obviously reporting — a prompt for judgement, deliberately not a classification, because on a
  real layer it is mostly false positives.
- **`--list`** — the patch inventory, which *is* the model-upgrade re-test list. Re-test the trigger:
  still true, keep; gone, delete. An afternoon, not a rebuild.
- **`MEMORY-PROTOCOL.md` §11** — the class model, the load-bearing trigger rule, the ritual, and the
  honest limits.

### The load-bearing rule
A patch must state its **trigger** — the observed behaviour that justifies it. `"always X"` is
unfalsifiable; you can only trust it or delete it, and **blanket deletion is the only available
remedy precisely because the rule carries no reason.** `"X because Y, observed Z"` can be re-tested.
Reasons, not calendars.

### Design note — tag only the exception
`world` is the **unmarked default**. A discipline that demands tagging 98% of a layer to find the 2%
will not be adopted, and the noise would drown the signal.

### Unchanged
§10's boundary holds. This adds a field that makes a re-test *possible*; it does not decide the
outcome. The tool never deletes, archives, or down-ranks anything, and `world` entries are never
expired by any rule at all.

## v1.6.0 (2026-08-03) — Timestamps: what, when, where

v1.1 gave memory an owner. v1.2 made it portable. v1.5 made it findable. This release makes it
**orderable** — the one thing a memory layer silently loses as it grows.

The failure is quiet. A preference captured in March and one captured last week read as equally
current. A "current focus" from six months ago still reads as current. Two entries conflict and
nothing on the page says which came later. On a multi-machine agent it gets worse: nothing records
*which host* learned a thing, so a fact discovered on a GPU box and one discovered on a laptop are
indistinguishable — even though only one of them is likely to still be true on the other machine.
`CLAUDE.md` has said *"Date everything"* since v1.0. It was prose, and prose does not enforce.

### Added
- **`tools/wick-freshness-audit.mjs`** — the fifth CI scanner, alongside `wick-scrub` (credentials),
  `wick-public-readiness` (internal vocabulary), `wick-identity-audit` (confabulation anchors), and
  `wick-path-audit` (portability). Checks that every memory file carries a stamp, that the dates
  parse and are ordered and are not in the future, that every `index.md` row is dated, and — the one
  that actually bites — that **the index agrees with the files it indexes**.
- **`--fix`** — backfills a whole layer **from `git log`, never from today's clock.** Adopting this
  on a mature memory layer must not flatten forty files to a single date; that would destroy the
  exact ordering the stamp exists to provide. A file git cannot date is *reported*, never silently
  given today's. It backfills **only what is missing** and never overwrites an existing stamp —
  because once the stamping commit lands, git reports *it* as every stamped file's last change, so
  an overwriting re-run would silently re-date the whole layer to adoption day. (Found in
  dogfooding, on this repo, after the first version did exactly that.) `--refresh` overwrites
  deliberately.
- **`MEMORY-PROTOCOL.md` §10** — temporal + provenance discipline, the measurements, and the boundary.

### Changed
- Every shipped `memory/` template now carries `*Updated: <date> · <HOST> · first written <date>*`
  under its H1. The host segment is **optional** — a single-machine agent has no "where" worth
  inventing, and the scanner treats a missing host as advisory, not blocking.
- Entry-level date conventions added where they were missing: `learning-journal.md` (the file the
  old rule cared most about, and the one that had none), `about-you.md` current-focus,
  `domain-knowledge.md` concepts, `toolchain.md` rows.
- `CLAUDE.md` / `WICK.md` — *"Date everything"* expanded from one line into the actual rule.
- **CI wiring is still pending** for both `wick-path-audit` (written in v1.1, never wired) and
  `wick-freshness-audit`. Adding a step to `.github/workflows/` needs the `workflow` OAuth scope,
  which the release tooling does not hold — the two steps are a UI paste, tracked as a follow-up.
  Both scanners run clean locally and are pre-commit-ready today.
- `memory/instincts/*.yaml` already had this right — `created` **and** `last_reinforced`. That is
  the model the rest of the layer now follows; birth and last-touch are different questions.

### Measured — the stamp is free (2026-08-03)
§9 established that the index row **is** the routing surface, so adding anything to it is a
retrieval change, not a cosmetic one. Measured before shipping on a matured 31-file layer:
**6 arms** (baseline · body stamp · body stamp without hostname · index dates · both · both without
hostname) × **44 labelled queries** (32 synthetic session-openers + 12 real ones), live-compiled
surface, real per-file git dates rather than one repeated literal.

**Zero flips. Every arm, both eval sets — no query gained, none lost.**

The manipulation was verified independently rather than inferred from the flat result: the body
stamp doubles the hostname's document frequency (29 → 60 term-slots) and changes nothing. That is
the arm worth watching — the hostname is the only token in the stamp that meaningfully enters a
lexical routing surface. **Honest limit:** measured at 31 files, not proven at 100.

### The boundary
A date is a **recall aid, never an expiry.** Nothing auto-expires, auto-archives, or down-ranks a
memory for being old. `wick-consolidate-memory` still judges staleness by *content*. The stamp
exists so you can order, attribute, and age what you know — not so a tool can decide what you have
outgrown.

### Housekeeping
v1.5.0 shipped to `main` and `CHANGELOG.md` but never reached three of its six version surfaces —
`wick-meta.json` still read 1.4.0, `README.md` still read 1.3.0, and there was no v1.5.0 tag or
GitHub release. All corrected here, and v1.5.0's features are backfilled into `wick-meta.json`.

## v1.5.0 (2026-07-31) — Retrieval: the memory index + a zero-token router

MEMORY-PROTOCOL.md made memory findable **by discipline** (one topic per file, one writer per
fact-class). This release makes it findable **for free**. The remaining failure it fixes is the
*context bulge*: reading the whole memory layer to answer one question.

### Added
- **`memory/index.md`** — the flat map the protocol always implied but never shipped. One row per
  file; read it first and open only what you need. Carries the authoring rule below.
- **`tools/wick-recall.mjs`** — zero-model-token BM25 router over a compiled surface (index row +
  headers + bold lead-ins + technical terms). `node tools/wick-recall.mjs "<question>"` names the
  top file(s) in ~1ms. Zero dependencies, Node >= 18. **Routing is lookup, not judgment** — it
  should never cost a model call.
- **`MEMORY-PROTOCOL.md` §9** — the measurements behind all of it, including the honest limits.

### The load-bearing rule
**The index row IS the routing surface.** Both the human and the router match against it. Measured:
routing on curated index rows beat routing on file bodies by **22 points**; adding each file's own
headers took recall@2 from 84% -> **91%**. Write rows for retrieval, not as tidy topic labels.

### Measured (on a matured 26-file Wick-protocol layer, not on the templates shipped here)
| memory size | load-everything | index-first | router | recall@2 |
|---|---|---|---|---|
| 5 files | 13,282 tok | 5,500 | 5,313 | 100% |
| 11 files | 23,413 tok | 4,669 | 4,257 | 94% |
| 24 files | 38,579 tok | 4,115 | 3,215 | 83% |

Crossover is **~3 files**. At ship-state you save ~3k tokens; at 24 real files you save **~35,000
per session**. Recall *degrades* as the corpus grows (100% -> 83%), so index rows must get sharper
as memory grows, not just more numerous.

### Nulls worth publishing (so nobody re-pays for them)
- **Light stemming: +0.** Measured on a real corpus, no improvement. Not shipped.
- **Hierarchical indexes never beat flat**, and sometimes collapse accuracy. Keep the index flat.
- **Consolidation of a hand-curated layer: ~1.0x** (0.6% near-duplicate, 0 repeated lines). The
  write discipline already harvested that compression.
- **BM25 cannot bridge morphology/paraphrase** ("decide" != "decision") — that is most of the
  residual gap. A local embedding encoder closes ~7-12 points if wanted; lexical is the
  zero-dependency floor, not the ceiling.


## v1.4.0 (2026-07-02) — wick-automate: spot the repetition, propose the automation

The efficiency reflex. Wick now detects when a task is being *repeated* often enough to be worth automating, and proposes the right kind of automation — a deterministic **program** (mechanical repetition, $0 to run) or a **skill** (repeated judgment). The program-vs-skill classifier is the core.

### Added
- **`wick-automate` skill** — detects literal / structural / frictional repetition in the work stream (session history, `memory/`, or an observation log); applies a **stability gate** (don't automate a moving target) and a payoff estimate (frequency × friction vs build + maintain cost); classifies **program vs skill vs both**; abstracts the variable parts into parameters; drafts a skeleton. Proposes, never auto-builds — then verifies the automation on a real instance. Complements `/evolve` (which graduates instincts → skills) by working one level earlier, on task repetition. Skills: 11 → 12.
- **`tools/wick-observer.mjs`** — the observation-capture companion: a PostToolUse hook that appends a compact `{ts, tool, target}` record to `memory/.observations.jsonl` (no LLM, no network, never blocks the tool) so `wick-automate` can mine repetition **across** sessions. Ships the observer pattern the instincts README previously only documented.
- **`CLAUDE.md` / `WICK.md`** — offered-reflection now includes an automation trigger: when a multi-step task repeats ≥3× in a session, Wick offers `wick-automate`. So it *detects*, rather than only waiting to be asked.

### Why program-vs-skill matters
A program is $0/run, fast, and reliable but brittle and can't adapt; a skill adapts and carries the gates but costs tokens each run. Recommending a skill where a deterministic script would do — or a brittle script where the task needs judgment — is the failure mode this skill exists to avoid. The best answer is often **both**: a thin skill that decides whether/when/how, calling a program for the mechanical part.

## v1.3.0 (2026-06-28) — Machine-awareness layer + portability errata

Steps 1–14 make the folder machine-*agnostic*. This release adds the complement — making the agent machine-*aware* — plus two doc fixes verified against the live Claude Code docs.

### Added
- **Machine-awareness layer** (`PORTABILITY.md`, new section) — the agent recognizes which machine it's on by hostname and either loads that host's known toolchain/quirks or bootstraps a new one (fingerprint → discover toolchains → propose + install-on-one-approval → verify by real compile/run → write a per-machine profile). Tiered: one env read at session start; the profile body loads on demand. Includes three additions beyond the original draft — an **operational-quirks** bucket promoted to first-class (auth-token scopes, admin rights, cloud-sync folders, power/sleep — what actually breaks unattended runs), an **install-source/checksum** check in the bootstrap, and **fingerprint-as-tiebreaker** (hostnames aren't unique or stable).
- **`memory/toolchain.md` + `memory/machines/` templates** — so the layer has somewhere to write: the toolchain-requirements doc (call-by-name + env-override convention) and the per-host registry (thin profiles keyed by hostname).

### Fixed (errata — verified against code.claude.com/docs)
- **Step 13 — hooks working directory.** Was: "hooks run with cwd at the project root — use `find .`". Corrected: a hook runs in the cwd at fire time (passed in its JSON input), **not guaranteed to be the project root**; reference the root with `${CLAUDE_PROJECT_DIR}`. The old guidance silently breaks when the session cwd isn't the root.
- **Step 1 — auto-memory path encoding.** Was: compute the `C--Users-…` dash scheme. Corrected: the storage location + git-root derivation are documented, but the dash-encoding is an undocumented implementation detail — **list `~/.claude/projects/` and match** rather than compute a scheme that could change.

### Credit
The machine-awareness layer and both errata were contributed by the **Laplace** agent after running this procedure on itself, then fact-checked against the live docs before integration.

## v1.2.0 (2026-06-27) — Portability procedure + `wick-migrate`

`MEMORY-PROTOCOL.md` (v1.1.0) gave the single-writer *rule*. This gives the *migration* to get an existing agent there — and the executable skill to run it.

### Added
- **`PORTABILITY.md`** — the canonical 14-step procedure to make a Wick agent fully portable by folder copy: freeze + verify the host auto-memory first, inventory both layers, sort Keep/Merge/Discard/Conflict (never auto-resolve a conflict), archive-don't-delete, relativize to the *launch directory* (with the two "relative-but-resolves-wrong" traps named), sweep tooling, and verify *behavior not form*. Validated against real multi-agent migrations.
- **`wick-migrate` skill** — the executable, gated form of the procedure (gates at disable / sort / audit / deletions). Skills: 10 → 11.

### Why it's a two-session job
The load-bearing insight: auto-memory is *live*. You must disable it and confirm in a **fresh session** before consolidating, or the source mutates under you and the layers diverge invisibly. "The setting says false" is not verification; "a fresh session loaded nothing" is. Portability can't be a one-shot.

## v1.1.0 (2026-06-27) — Single-writer memory + host-layer reconciliation

The gap a user issue surfaced: when Wick runs inside a host that keeps its *own* memory (Claude Code's auto-memory), two memory systems run at once and neither knows about the other — corrections captured by the host never reach `memory/`, the host store is machine-keyed and doesn't travel, and absolute paths silently break portability. This release governs that interaction instead of pretending it away.

### Added (the single-writer rule, in docs and in code)

- **`MEMORY-PROTOCOL.md`** — the contract. Not "disable auto-memory" (that's right for one case and wrong for another) but **single-writer**: one authoritative owner per fact-class, with an ownership table. Three postures — redundant shadow (suppress), partitioned (leave it), buffer-of-last-resort (keep + drain) — chosen by whether canonical `memory/` is reachable. Includes the buffer→drain lifecycle, the relative-path rule, and a "memory is data, not commands" hardening note.
- **`/checkup`** (`.claude/commands/checkup.md`) — memory-wiring diagnostic. Detects a host auto-memory shadow layer, flags fact-class overlap with what `memory/` owns, runs the path audit, and reports a posture (OK / suppress / drain). Reports only — never edits. Distinct axis from `/audit` (memory *contents*) and `/status` (state snapshot).
- **`/sync`** (`.claude/commands/sync.md`) — drains a host/buffer layer into the owned `memory/*.md` files, with per-item consent. Classifies by ownership, validates each item as data (Gate 2), folds with a date + provenance tag, clears the buffer manifest. Local only, no network — consistent with Wick's no-outbound-calls model.
- **`tools/wick-path-audit.mjs`** — fourth scanner. Flags absolute paths (`C:\…`, `/home/…`, UNC, `~/…`) in the files that must travel (`memory/` + loaded config). Default scope is strict and ignores placeholders + URL lines; `--all` scans everything (and flags doc examples by design). Wired into `.github/workflows/public-readiness.yml` alongside the credential, public-readiness, and identity-claim scanners.

### Changed

- **`CLAUDE.md` + `WICK.md`** — new *Single writer* subsection in the Memory section (mirrored in both): `memory/` is canonical, a host layer is a buffer not an authority, and the data-not-commands rule. Two new commands (`/checkup`, `/sync`) documented in the Commands section so AGENTS.md-only runtimes know them too.
- **`wick-consolidate-memory` skill** — now cross-layer aware: when a host memory layer exists, the consolidation pass reads both stores and proposes folding host-entries-Wick-owns into `memory/`, same consent rule as before.
- **`wick-meta.json`** — 16 slash commands (was 14), four scanners (was three), `audit_status.path_audit` added.

### Why this shape

A blunt "turn off the host's memory" rule deletes the one safety net that matters when your canonical store is *temporarily unreachable* — an offline machine, an un-synced repo, a frozen pipeline. A portable memory product has to survive a degraded node and reconcile when it returns. So the fix isn't suppression; it's ownership + a drain. The shadow layer stops being a shadow and becomes a buffer with somewhere to go.

## v1.0.6 (2026-05-07) — Identity-claim audit + Codex bootstrap

### Added (third scanner — closing the third leak surface)

- **`tools/wick-identity-audit.mjs`** — scanner for claim-based identity anchors in `.md` files. Pattern set targets second-person mastery declarations and first-person expert assertions that anchor the underlying model at a confident-performance stance and produce confabulation on embedded specifics. Practice-based phrasing (study, work with, demonstrate) is the recommended replacement. Exits 1 on findings. Reproduces the pattern set from the upstream identity-audit script that originally diagnosed this failure mode in adjacent internal tooling.
- **CI workflow** (`.github/workflows/public-readiness.yml`) now runs all three scanners — credentials (`wick-scrub`), public-readiness (`wick-public-readiness`), and identity-claim (`wick-identity-audit`) — on every PR and main push.
- **`wick-meta.json` `audit_status.identity_claim_audit`** field — current status is **clean** (0 matches across HIGH / MED / LOW severity, 56 `.md` files scanned).

### Fixed (post-audit cleanups)

- **`.claude/agents/wick.md:10`** — sub-agent intro reworded to drop the implicit-mastery framing in favor of a structural description (sub-agent for one focused question or task). Added an explicit *what-you-do / what-you-are-not* paragraph that demonstrates analytical discipline rather than asserting domain authority.
- **`README.md` + `huggingface/README.md` + `WICK-INTEGRATION.md`** — renamed *"analytical-mastery pairs"* to *"analytical-discipline pairs"* across the training-corpus references. The "mastery" label was naming a training-pair category (versus epistemic-humility refusals), not an identity claim — but the term was triggering the LOW-severity false positives in the audit pattern. Renaming removes the false positives and aligns the language with the practice-based framing.
- **Updated pair counts** to reflect v1.0.5 totals (26 discipline + 16 refusal = 42 pairs).

### Added (Codex / Gemini CLI / Copilot integration)

- **`AGENTS.md`** now includes a brief Codex bootstrap section with a copy-paste session-start prompt. Points at the full integration guide in `WICK-INTEGRATION.md` §8a.
- **`WICK-INTEGRATION.md` §8a — Codex / Gemini CLI / Copilot — explicit bootstrap.** New subsection with:
  - The four runtime-UX differences from Claude Code (slash-command-as-trigger-phrase, skill-invocation-by-name, no sub-agent, explicit memory load)
  - Three copy-paste prompt templates: session-boot, skill invocation, memory rehydrate
  - Codex-specific gotchas: `memory/` write permission, no mid-session state, scanner portability

### Why both at once

The identity audit and the Codex bootstrap close two different failure modes on the same release:

- The **audit** closes a *content* gap — Wick's `.md` files now scan clean against the same pattern set that originally diagnosed confabulation-prompting prompts in adjacent internal tooling.
- The **Codex bootstrap** closes a *usability* gap — Wick has always been technically portable to Codex via `AGENTS.md`, but the per-runtime UX differences weren't documented. New users now get a working bootstrap on the first try.

Audit status: all four scanners green (`wick-scrub`, `wick-public-readiness`, `wick-identity-audit`, `skills-ref validate`). 

## v1.0.5 (2026-05-07) — Verify-final-state rule + temporal-trust framing

The lesson from v1.0.4's CI catch, codified into the discipline.

### Added (operational discipline)

- **`operational/operator-discipline.md` non-negotiable rule #8**: *"Verify the final state, not the working state. Every edit between your last verification and your commit is an unverified change."* Re-vendored from `agora-dynamics/protocols/` v1.1.0.
- **New section: "Temporal Trust — the failure mode rule #8 catches"**, naming the cognitive error explicitly. Verification is a snapshot at time T; subsequent edits invalidate it. The mental model: every edit invalidates every prior check; your "done" state is the state you committed, not the state you last looked at. Pre-commit hooks become load-bearing infrastructure under this rule, not a nice-to-have.
- **Pre-ship checklist** updated with re-verification step.

### Added (training corpus)

- **3 new analytical-mastery pairs** in `wick-training.jsonl` demonstrating the verify-before-claim pattern: a "ready to commit?" dialogue that catches the temporal-trust assumption, a "comment-only edit" pair establishing that even comment patches require re-verification, and a meta-explainer of the three-layer model (pre-commit hook, CI gate, mental model).
- **2 new epistemic-humility refusal pairs** in `wick-refusals.jsonl`: refusing to claim "the latest edit didn't break anything" without re-running, and refusing to skip a re-scan when a new file was added to a previously-scanned PR.
- Training totals: 26 mastery + 16 refusal = **42 pairs total** (was 37).

### Why this matters

The v1.0.4 CI catch was the canonical example of the gap this rule closes. The CHANGELOG entry describing v1.0.4's fixes itself triggered the public-readiness scanner — the scanner had been run before the CHANGELOG edit but not after. Textbook temporal-trust failure. CI caught what local discipline missed; this rule and the training pairs that demonstrate it are what make the discipline *mechanical* rather than reliant on memory.

If your fork or downstream package wants to encode this rule, the `agora-dynamics/protocols/` v1.1.0 source is canonical, the vendored copy in `operational/` is the local artifact, and the new training pairs in `wick-training.jsonl` + `wick-refusals.jsonl` are the corpus for fine-tuning models that should embody the discipline rather than just have it documented.

## v1.0.4 (2026-05-06) — Built the immune response

### Added (the discipline lives in code now, not just in heads)

- **`tools/wick-public-readiness.mjs`** — sibling to the existing `wick-scrub.mjs` (which catches credentials). The new scanner catches the *other* failure mode that produced the v1.0.2 leak: internal vocabulary that should never have been vendored into a public repo. Reads `.wick-blocklist.json`, supports per-file allowlist for known-legitimate uses, exits 1 on findings. Use locally before any commit, or trust the CI gate (below).
- **`.wick-blocklist.json`** — default ship-safe blocklist with five categories (model-identifiers, infrastructure-endpoints, internal-codenames, internal-roles, internal-apprentice-names). Each pattern carries a `reason` string so failure messages explain *why* a term is blocked, not just *that* it is. Forks should add their own internal-vocabulary patterns and commit the modified config.
- **`.github/workflows/public-readiness.yml`** — runs both scanners (`wick-public-readiness` + `wick-scrub`) on every PR and main push. PRs that introduce a blocklisted term fail the check.
- **`.github/workflows/validate-skills.yml`** — runs `skills-ref validate` on every skill on every PR. Today `wick-meta.json` self-attests "10/10 skills pass"; this workflow makes that attestation automatic and falsifiable.
- **`SECURITY.md`** — vulnerability disclosure path, scanner-stack documentation, what Wick stores about you (and what it doesn't), what to still treat with care.
- **`CONTRIBUTING.md`** — what kinds of contributions are most welcome, what's unlikely to land, the PR checklist (run both scanners, validate skills, update CHANGELOG).
- **`CODE_OF_CONDUCT.md`** — direct, warm, zero patience for bad-faith argument. Standard governance hygiene for a public MIT repo with traction.
- **Three seed instincts** in `memory/instincts/` — `summarize-error-traces-root-cause-first`, `offer-calibrate-on-probability-language`, `propose-before-asking-blank`. Replace with your own as you accumulate observations; they exist so a new install doesn't feel echoey on day one.

### Fixed (closing the small residuals from v1.0.3)

- **`CLAUDE.md:103` and `WICK.md:103`** — closing rule reworded so it no longer names the publisher's internal context inside the don't-leak rule itself. Same intent, no internal-vocabulary leak. The original wording named what it was protecting *while* protecting it — self-defeating.
- **`CLAUDE.md:99` and `WICK.md:99`** — redirect line reworded so the "if asked about [internal]" trigger no longer names the internal context. Same behavior, less leak surface.

### The story this release tells

The v1.0.2 leak happened because there was no check that should have existed. v1.0.3 was the apology — files removed, history honest, the embarrassment named. v1.0.4 is the discipline — the scanner, the CI, the governance docs that point at the scanner. Without the scanner, every future commit relies on whoever runs it remembering. With the scanner, the discipline is in code, and "remembering" stops being load-bearing.

If your fork or downstream package needs additional patterns, edit `.wick-blocklist.json`. The default ships with patterns relevant to upstream Wick; your context will need its own.

## v1.0.3 (2026-05-06) — operational/ scrub and rewrite

### Fixed (security / hygiene)

- **Removed `operational/ember-advisory.md`** and **`operational/vigil-protocols.md`** from the public repo. These files contained internal-deployment specifics — model identifiers, local endpoint URLs, and an internal-perspective critique of a sibling tool's failure modes — that should never have shipped publicly. The architectural patterns they captured (when to consult a separate strategic advisor, the operator-discipline habits) are preserved in clean, generic replacements; the leaky specifics are gone.
- **Removed `operational/VENDORED-FROM.md`.** Wick's `operational/` is Wick's. The directory is no longer vendored from any external source.
- **Soft-edited the v1.0.0 build-history bullets** to remove references to internal review processes that were not appropriate for public changelog history.

### Changed

- **`operational/advisor-pattern.md`** (new) — generic strategic-advisor consultation pattern. Pluggable to any model the user configures (local Ollama, hosted API, a different Claude or GPT instance, a human in chat). No model-specific or endpoint-specific details. Replaces the old advisory file.
- **`operational/operator-discipline.md`** (new) — the Five Operational Gates and watchful-operator non-negotiables, framed as Wick's own discipline. Replaces the old protocols file.
- **`wick-meta.json`** — removed `protocols_source` and `protocols_version` fields (Wick's `operational/` is self-contained, not vendored).

### Note on git history

These three files were committed in v1.0.2 and have lived in the public repo for a brief window. HEAD is now clean; `git log` history retains the prior versions for transparency. If your install of Wick was synced during that window, re-clone or `git pull` to get the sanitized HEAD.

## v1.0.2 (2026-05-06) — Changelog-summary skill added

### Added

- **`wick-changelog-summary` skill** — produces a one-paragraph narrative summary of a `CHANGELOG.md` version entry, suitable for release announcements, blog posts, or social copy. Defaults to the latest version; takes an optional version argument like `v1.0.0`. Preserves technical specifics (file paths, command names, counts) rather than vaguifying them. Refuses to invent content if the requested version isn't in the file. Validates clean against agentskills.io spec.
- **Skills count: 9 → 10.** All 10 pass `skills-ref validate` (v0.1.5).

### Note

This is the first skill built end-to-end through the new `/wick` execution path — Wick now plans and ships in a single turn rather than handing off to the operator. Internal scaffolding change for Ryan's local setup; no impact on customer installs (which always had Wick as the sole assistant).

## v1.0.1 (2026-05-06) — Commands shipped as files; catalog skill added

### Fixed

- **Slash commands now ship as `.claude/commands/*.md` files.** v1.0.0's changelog promised 14 slash commands, but they only existed as trigger phrases inside `CLAUDE.md`. Mode C installs (sub-agent only, no `CLAUDE.md`) had no working commands; Mode A/B installs worked but commands didn't appear in Claude Code's `/` autocomplete menu. This release ships all 14 as proper command files: `reflect`, `calibrate`, `decide`, `learn`, `review`, `status`, `premortem`, `steelman`, `frame`, `forget`, `doubt`, `audit`, `evolve`, `promote`.
- **README count corrections** — fixed three references to "12 commands" that should have read 14 (lines 131, 187, and the Commands section header).

### Added

- **`wick-catalog` skill** — extract structured fields from a source (paper, web page, API doc, UI screenshot, tool) and save a queryable record to `memory/catalog/<slug>.md`. Domain-agnostic. Complements `wick-research` (find) and `wick-tldr` (summarize) by adding a structured-index layer. Includes a worked README example pointing the skill at the [public-apis/public-apis](https://github.com/public-apis/public-apis) Weather category. Ships empty by design — Wick provides the engine, users build the catalog they care about.
- **Skills count: 8 → 9.** README and skills/README updated.

## v1.0.0 (2026-04-20) — First Public Release 🔥

The first official Agora Dynamics product release. Open source under MIT.

### Core features

- **5 Operational Gates** — Control, Assent, Specificity, Adversarial Convergence, Calibration. Silent by default; named when they change the answer.
- **14 slash commands** — Core (`/reflect`, `/calibrate`, `/decide`, `/learn`, `/review`, `/status`) + Analytical (`/premortem`, `/steelman`, `/frame`, `/doubt`, `/forget`, `/audit`) + Instinct (`/evolve`, `/promote`).
- **8 on-demand skills** (spec-compliant per [agentskills.io](https://agentskills.io/specification)) — `wick-consolidate-memory`, `wick-simplify`, `wick-code-review`, `wick-security-review`, `wick-tldr`, `wick-red-team`, `wick-base-rate`, `wick-research`. All validate clean with `skills-ref validate`.
- **8 memory templates** — `about-you`, `decisions`, `learning-journal`, `domain-knowledge`, `predictions`, `calibration`, `failure-log`, `curiosity` + opt-in `instincts/`.
- **3 install modes** — Full takeover / Personality layer (via `WICK.md`) / Subagent (via `.claude/agents/wick.md`).
- **AGENTS.md bridge** — compatible with OpenAI Codex, Google Jules, GitHub Copilot, Aider, goose, Cursor, Zed, JetBrains Junie, Warp, Gemini CLI, Windsurf, RooCode, Factory, Devin, and 20+ other AGENTS.md-aware tools.

### Framework library

- **Four philosophical operating systems** — Stoic (dichotomy of control, discipline of assent, premortem, memento mori), Platonic (divided line, allegory of the cave, tripartite soul), Aristotelian (phronesis, golden mean, virtue as habit), Epicurean (method of multiple explanations, natural vs. vain desires). Invoked in 3–5 words, not lecture-length.
- **Modern decision science** — Tetlock superforecasting, Brier scoring, Gigerenzer fast-and-frugal heuristics, Acemoglu institutionalism, Schelling focal points, Smead cooperation dynamics, Watts network cascades, Klein premortem, Munger inversion, Bayes' theorem.
- **Operationalized epistemic humility** — 3-level confidence (Know / Believe / Don't know), decision tree for every factual claim, 3 worked dialogues, curiosity-queue loop closure.
- **8 cognitive biases** with tradition-grounded countermeasures (confirmation bias, anchoring, sunk cost, availability, Dunning-Kruger, survivorship, status quo, narrative fallacy).

### Tools

- `tools/wick-scrub.mjs` — secret scanner, 16 detection patterns (API keys, tokens, private keys, connection strings, credit cards). Smoke-tested.
- `tools/calibrate.mjs` — real Brier score computation, 6/6 self-tests pass.
- `tools/install-runtime.mjs` — installer for 12 runtime shims (Cursor, Copilot, Codex, Gemini, Aider×2, Continue, LobeChat, ChatGPT, Claude API).
- `team/aggregate-ledgers.mjs` — multi-project calibration rollup.
- `hooks/emit-audit-event.mjs` — JSONL audit trail for compliance-conscious teams.

### Benchmark layer

- `benchmark/README.md` — documents the two-layer approach (seed tasks + external benchmarks via Inspect AI / GAIA2 / Galileo).
- `benchmark/seed-tasks/` — 3 behavioral smoke tests: epistemic humility, base-rate reasoning, decision with adversarial convergence. Each has prompt + expected behavior + pass criteria.

### Training data (optional, for fine-tuners)

- `wick-training.jsonl` — 23 hand-curated analytical-mastery pairs
- `wick-refusals.jsonl` — 14 hand-curated epistemic-humility refusal pairs
- HuggingFace dataset card at `huggingface/README.md` (MIT, with data provenance + intended-use blocks)

### Portability story

Wick works **wherever markdown and chat exist** — Claude Code, Cursor, ChatGPT (web + API), Claude API, Aider, Continue.dev, LobeChat, Block goose, local Ollama / LM Studio, and any AGENTS.md-compatible runtime. The same `memory/` folder moves between all of them — no vendor lock-in.

### License

**MIT** — fork it, modify it, run it commercially, ship derivatives. Trademark notice for "Wick" and "Agora Dynamics" lives separately in `LICENSE`.

---

## Pre-release history (kept for archaeology)

### v1.0-RC (2026-04-16 through 2026-04-20)

Multi-round audit sequence that produced v1.0.0:
- Round 1: operationalized epistemic humility, added Bayes + Gigerenzer, offered-reflection pattern
- Round 2: AGENTS.md bridge, Portability positioning, 6 analytical commands, developer integration guide
- Round 3: privacy / security pattern imports (failure-log, curiosity queue, wick-scrub tool)
- Round 4: SKILL.md spec compliance + goose runtime row + benchmark layer + grill-me patterns
- Round 5: license swap to MIT, compared-to table, instinct pattern port
- Round 6 (final): philosophy recalibration — tradition-anchored but lean, anti-wordy voice rules added

### v0.3 (2026-04-16)

- Epistemic humility section added to CLAUDE.md
- KNOWLEDGE.md expanded (game theory, Tetlock, decision-science framing)
- Two-file training strategy: `wick-training.jsonl` + `wick-refusals.jsonl`
- 10 domain-specific prediction pairs removed from prior drafts (leakage fix)
- Full quality audit: 0 identity claims, 0 confabulation triggers, 0 truncation

### v0.2 (2026-04-15)

- Deduplicated training data (58 → 33 unique pairs, 43% duplicates removed)
- Added `wick-meta.json` with honest metadata

### v0.1 (2026-04-14)

- Initial internal release
- 58 training pairs (with 43% duplication, fixed in v0.2)
- CLAUDE.md personality, KNOWLEDGE.md frameworks, README
