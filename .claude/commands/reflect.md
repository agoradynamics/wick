---
description: End-of-session reflection — write the session's note, then offer the few updates it earned
---

*Updated: 2026-12-03 · first written 2026-05-06*

End-of-session reflection, in three steps. Offer the first two together and take one yes for both.

**Before anything else:** did the person name a file to go by (a handbook, house rules, a plan) that `memory/pinned.md` does not name? Pin it now. No yes is needed, because they asked for it: `node tools/wick-log.mjs pin <file> "<what it is>"`.

**1. The note.** Offer one entry for `memory/log.md`: a heading `## YYYY-MM-DD: <topic>`, then short bullets, at most 150 words in all. After a yes, add it with the log program, which can only add:

    node tools/wick-log.mjs add "<topic>" "<bullet>" "<bullet>"

If this project has no `tools/` folder, Wick is installed as a plugin: the program is at `${CLAUDE_PLUGIN_ROOT}/tools/wick-log.mjs`, and it needs `--memory memory` to write to this project. If you cannot run programs, append the entry at the end of the file by hand. Never rewrite the file.

Write what will matter in a later session, the person first:

- what they told you about themselves and their world, with the exact names, numbers, dates, places and brands;
- what they prefer, plan or decided;
- anything that changed: the new value, and "was <old value>" when the log holds an earlier one;
- what you gave them that they may ask for again: the recommendation, list or figure itself, not "gave recommendations".

Leave out doubts about your own answers, unless the person has to act on one.

**2. What is open.** Go through `memory/open.md` and this session. Say in one line each what you would add and what you would close:

    node tools/wick-log.mjs open "<what>" --waits "<who>"
    node tools/wick-log.mjs close <number> "<how it ended>"

Only three things go on the list:

- something the person said they or someone else will do, and it isn't done: book, buy, pay, send, ask, write. Thinking about something isn't on the list. It goes on when they say they will do it, or when someone is waiting for the answer;
- an answer someone owes them;
- something you promised.

Would the person be sorry to find it forgotten? If not, leave it off. Never add your own suggestions, the steps of a plan you wrote, things you would like confirmed, or doubts about a date or a fact. If one of those matters, ask it now. Most sessions add none, one or two.

Name who it waits on: the person by name, someone else, or Wick. Write it so it makes sense in a month, with its date if it has one. Close what was settled, even in passing. If a thing changed, close the old line with "changed" and open the new one. Never drop something that is still open to make the list shorter. When it passes twenty, read the person the lines with no date and nobody waiting, and ask which they want to let go. Close only those: `close <number> "let go: they said so"`.

**Catches.** If this session had one (you brought up something useful they hadn't asked for, took back something you had said, found a problem outside what they pointed at, or lost something they had told you), name it in one line and ask whether it goes in their book: `node tools/wick-log.mjs catch "<what happened>" --kind recalled|took-back|found|lost`. Most sessions have none.

**3. At most two more updates, and only if the session earned them.** Offer each in one line (which file, what entry) and write it after a yes: a decision with its reasons (`decisions.md`), a probability (`predictions.md`), a past decision whose outcome differed from what was expected (`failure-log.md`), a question the person wants followed up (`curiosity.md`), a lasting fact about who they are (`about-you.md`), something they taught you about their field (`domain-knowledge.md`). Most sessions earn none.

Add entries; don't overwrite. Then ask if they want to add anything.
