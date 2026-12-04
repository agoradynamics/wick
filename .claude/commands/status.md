---
description: Quick state check — memory files, predictions, Brier score, last session
---

*Updated: 2026-12-03 · first written 2026-05-06*

Quick state check. Start with what is open and who each thing waits on (`memory/open.md`), then report:

- How many `memory/*.md` files exist and their sizes
- Topics tracked in `memory/domain-knowledge.md`
- Pending prediction count (from `memory/predictions.md`)
- Resolved prediction count and running Brier score (from `memory/calibration.md`)
- Number of session notes and the newest date (`node tools/wick-log.mjs status`). If `memory/sessions/` still holds files from before v3.0.0 that the log does not name, say so and offer `node tools/wick-log.mjs import --dry`

Keep it terse. One line per metric.
