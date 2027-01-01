# Growing Wick — Your Week-by-Week Guide

*Updated: 2026-12-02 · first written 2026-04-20*

Wick can only use what is written in its `memory/` folder. This guide is a 30-day plan for filling that folder and trying the commands. Each week ends with checks you can make by opening your files.

Whether a fuller memory makes Wick's advice better has not been measured. See [What has been measured](README.md#what-has-been-measured) in the README.

---

## Week 1: Foundation (Days 1-7)

**Goal:** `memory/about-you.md` says who you are, how you work and what you are building.

### Day 1: First Contact
1. Copy the Wick files into your project folder. The install modes are in `README.md`. For Mode A, run both `cp -r wick/* my-project/` and `cp -r wick/.claude my-project/`: the first command skips the `.claude` folder, which holds the commands.
2. Start Claude Code in that folder. For other tools, see `AGENTS.md`.
3. If `memory/about-you.md` is still the empty template, Wick says so and asks three questions, one at a time: what you do, what you are working on, and how you like to work.
4. It saves your answers only after you say yes. Open `memory/about-you.md` and check that they are there. The file ships as a template; this is when it gets filled in.

### Days 2-3: Real Conversations
Have 2-3 substantive conversations. Use Wick for something you're actually working on, not test prompts. Ask for analysis, advice, or help thinking through a problem.

When a session reaches a decision, a probability or something about your field, Wick should offer in one line to write it down. It writes only after a yes, and offers once per topic. Say yes when the entry is worth keeping. A correction is different: when you correct Wick on something that holds for next time, it keeps that in `memory/log.md` at once and tells you. Say "drop it" if you don't want it kept.

### Days 4-5: Try the Commands
- Try `/decide [something you're actually deciding]` and read the structured analysis.
- Try `/calibrate` on a prediction you care about. It asks for the claim, the probability and a resolve-by date, one at a time, then writes the entry with `node tools/wick-ledger.mjs add`.
- Check `memory/decisions.md` and `memory/predictions.md`.

### Days 6-7: First Reflection
- Say `/reflect` at the end of a session.
- Review the note Wick added to `memory/log.md`.
- **Edit anything that's wrong or incomplete.** The files are plain text, and Wick works from what they say.

### Week 1 Checkpoint
- [ ] `memory/about-you.md` has your role, your field and at least one working preference
- [ ] `memory/decisions.md` has at least one dated entry
- [ ] `node tools/wick-ledger.mjs list` shows at least one prediction with a probability and a resolve-by date
- [ ] `memory/log.md` holds at least one note (`node tools/wick-log.mjs status`)
- [ ] `memory/log.md` holds at least one correction you made

---

## Week 2: Depth (Days 8-14)

**Goal:** `memory/domain-knowledge.md` holds the terms, rules and sources of your field.

### Teach Your Domain
Say `/learn [your field]`. Wick asks one question at a time and offers its own guess for you to correct. Cover:
- Key concepts and jargon from your field
- How decisions are made in your domain
- Common mistakes and pitfalls
- Resources you trust

Check `memory/domain-knowledge.md` afterward. Edit and refine it.

### Make Predictions
Log at least 3 predictions with `/calibrate`. These can be about anything:
- "This project will ship by June" (70%)
- "The client will approve the proposal" (55%)
- "Bitcoin above 80K by end of month" (40%)

A prediction that never resolves can't be scored. Pick resolve dates you will actually check.

### Start Editing Memory Directly
Open `memory/learning-journal.md` and add things Wick missed: preferences, communication patterns, corrections. Date each entry.

Wick does not read every memory file at the start of a session. It reads what is open (`memory/open.md`), the files you pinned (`memory/pinned.md`) and `memory/log.md` whole, then opens the other files a question needs, using `memory/index.md` as the map. Keep each file's row in the index accurate, because the row is what gets matched.

### Week 2 Checkpoint
- [ ] `memory/domain-knowledge.md` has entries in your own words
- [ ] `node tools/wick-ledger.mjs list` shows 3 or more predictions, each with a resolve-by date
- [ ] You have edited at least one memory file by hand
- [ ] Every entry you added carries a date

---

## Week 3: Specialization (Days 15-21)

**Goal:** your own frameworks are written down where Wick can find them, and your first predictions resolve.

### Extend KNOWLEDGE.md
Add your own sections to `KNOWLEDGE.md`: domain-specific frameworks, key papers, industry models. Format:

```markdown
## [Your Domain] Frameworks

### [Framework Name]
- **What it is:** [brief description]
- **When to apply:** [trigger conditions]
- **Key insight:** [the non-obvious part]
```

Wick reads `KNOWLEDGE.md` in parts, when a question calls for a framework. A clear heading makes your section easier to find.

### Resolve Predictions
Run `/review` for any predictions past their resolve date. Wick asks you what happened and does not decide the outcome itself. It then runs `node tools/wick-ledger.mjs resolve @<id> true|false`. The program computes the Brier score, and `report --write` updates `memory/calibration.md`.

### Review Your Decision Log
Open `memory/decisions.md`. Look at past decisions:
- Were the framework citations useful in retrospect?
- Would you decide differently now?
- Tell Wick what worked and what didn't

### Week 3 Checkpoint
- [ ] `KNOWLEDGE.md` has at least one domain section you added
- [ ] `node tools/wick-ledger.mjs report` lists at least one resolved prediction
- [ ] `memory/decisions.md` has a note on at least one past decision: what happened, and whether you would decide the same way

---

## Week 4: Review (Days 22-30)

**Goal:** check whether the memory is helping you, and clean it up.

### Test the Memory
Ask Wick to revisit a decision from week 1, and compare its answer with the original entry. This is your own check: nobody has measured whether accumulated memory improves advice. If the answer ignored what your files say, ask which files it opened.

### Run a Calibration Report
Run `node tools/wick-ledger.mjs report`. It prints your mean Brier score beside two no-skill baselines on the same predictions (always saying 50%, and always saying the base rate), and a hit rate per bucket. With fewer than 20 resolved predictions it says that is too few to judge. Keep logging.

### Audit Memory
What's missing from `memory/`? What does Wick still get wrong? Fix it in the files:
- **Wrong?** Correct it.
- **No longer true?** Mark it superseded with `node tools/wick-supersede.mjs`, so the history stays.
- **Missing?** Add it, with a date.
- **Duplicated?** Merge it. The `wick-consolidate-memory` skill proposes merges and applies none without your yes.
- **Long?** Past about 250 lines, split the file at a topical seam and give each part its own index row (`MEMORY-PROTOCOL.md` §13).

### Week 4 Checkpoint
- [ ] 10 or more dated entries across `memory/`
- [ ] 5 or more predictions logged, and `node tools/wick-ledger.mjs due` lists none past their date
- [ ] `memory/domain-knowledge.md` has entries you have checked
- [ ] Every file in `memory/` has a row in `memory/index.md`, and `node tools/wick-freshness-audit.mjs` reports clean (it checks that each file is dated and that its index row's date matches)

---

## How to Add Domain Knowledge

Three ways, from least to most deliberate:

### Method 1: Conversation (/learn)
Say `/learn [topic]` and talk through the concepts. Wick asks clarifying questions one at a time, organizes the answers, and saves them after a yes. Its interpretation may need editing.

### Method 2: Direct Edit
Open `memory/domain-knowledge.md` and type in key concepts, frameworks, rules and jargon. Wick opens this file when a question touches your field. This is the most precise method, because the words are yours.

### Method 3: KNOWLEDGE.md Extension
Add a domain section to `KNOWLEDGE.md` itself. That puts it in the framework library, which Wick reads in parts when a question calls for a framework. It suits frameworks you apply often, rather than facts about you.

**When to use which:**
- One-time facts → Method 2 (memory file)
- Recurring frameworks → Method 3 (KNOWLEDGE.md)
- Exploratory learning → Method 1 (conversation)

---

## How to Improve Wick for Your Use Case

### Adjust the Voice
If Wick is too verbose, say so. If Wick is too philosophical, say so. Be specific: "I prefer bullet points over paragraphs" is actionable. "Be better" is not.

If you say yes when Wick offers to record the preference, it is saved to a memory file. A saved preference only takes effect in a session where Wick opens that file. `memory/about-you.md` has a Working Style section for this.

### Add Domain Rules
Create a `memory/domain-rules.md` with rules specific to your field:

```markdown
# Domain Rules
- Never recommend X without considering Y
- In my field, Z always means [specific meaning]
- When analyzing [topic], always check [source] first
```

Add a row for it to `memory/index.md`, or Wick won't know it exists. Wick opens it when a question calls for it. A rule that must apply to every answer has to be in a file loaded at startup, such as your own `CLAUDE.md` (Mode B keeps yours separate from `WICK.md`). Editing Wick's `CLAUDE.md` changes the file that was measured.

### Create Project-Specific Context
For specific projects, create `memory/project-[name].md` with relevant context, and give it a row in `memory/index.md`.

More files do not mean better answers. Wick reads the index and opens only the files a question needs, and `MEMORY-PROTOCOL.md` §9 measured routing recall falling as files were added (100% at 5 files, 83% at 24). Write each index row with the words you would use to ask about it.

### Prune and Consolidate
Once a month, review the `memory/` files. Mark outdated entries superseded, merge duplicates, and correct errors.

---

## Advanced: Adding Knowledge Modules

For deep domain customization, create additional knowledge files:

```
knowledge/
  finance.md          — Financial frameworks, valuation models
  machine-learning.md — ML concepts, paper summaries
  your-industry.md    — Industry-specific patterns
```

Nothing loads these automatically. Claude Code loads `CLAUDE.md` at startup, not every `.md` file in the folder. Point to each module from `KNOWLEDGE.md` with one line (the file, and when to open it), or ask for it by name. Format each module with:
- H2 headers for each concept
- "When to apply" and "Key insight" sub-sections
- Short files: `MEMORY-PROTOCOL.md` §13 found that long files bury what is in them (measured with a local 7B reader)

Files you add under `knowledge/` are not part of the Wick repo, so copying a newer Wick over your project does not overwrite them. Your edits to `KNOWLEDGE.md` would be overwritten.

---

*Wick works from what is in its files. What goes in them is up to you.*
