---
description: End-of-session reflection — write the session's note, then offer the few updates it earned
---

*Updated: 2026-12-02 · first written 2026-05-06*

End-of-session reflection, in two steps.

**1. The note.** Offer one entry for `memory/log.md`: a heading `## YYYY-MM-DD: <topic>`, then short bullets, at most 150 words in all. After a yes, add it with the log program, which can only add:

    node tools/wick-log.mjs add "<topic>" "<bullet>" "<bullet>"

If this project has no `tools/` folder, Wick is installed as a plugin: the program is at `${CLAUDE_PLUGIN_ROOT}/tools/wick-log.mjs`, and it needs `--memory memory` to write to this project. If you cannot run programs, append the entry at the end of the file by hand. Never rewrite the file.

Write what will matter in a later session, the person first:

- what they told you about themselves and their world, with the exact names, numbers, dates, places and brands;
- what they prefer, plan or decided;
- anything that changed: the new value, and "was <old value>" when the log holds an earlier one;
- what you gave them that they may ask for again: the recommendation, list or figure itself, not "gave recommendations".

Leave out doubts about your own answers, unless the person has to act on one.

**2. At most two more updates, and only if the session earned them.** Offer each in one line (which file, what entry) and write it after a yes: a decision with its reasons (`decisions.md`), a probability (`predictions.md`), a past decision whose outcome differed from what was expected (`failure-log.md`), a question the person wants followed up (`curiosity.md`), a lasting fact about who they are (`about-you.md`), something they taught you about their field (`domain-knowledge.md`). Most sessions earn none.

Add entries; don't overwrite. Then ask if they want to add anything.
