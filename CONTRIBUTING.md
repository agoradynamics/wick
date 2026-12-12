# Contributing to Wick

*Updated: 2026-11-18 · first written 2026-05-06*

Wick is small, opinionated, and MIT-licensed. Contributions welcome — especially the kind that sharpen the discipline rather than expand the surface.

## What contributions are most welcome

- **Bug fixes in `tools/`** — the scanners (`wick-scrub.mjs`, `wick-public-readiness.mjs`, `wick-identity-audit.mjs` and the audits beside them), the ledger (`wick-ledger.mjs`), recall (`wick-recall.mjs`, `wick-ask.mjs`). Reproducible, tested, narrow. `node tools/wick-selfcheck.mjs` holds the tools' own tests.
- **New skills** — additional `.claude/skills/wick-*/SKILL.md` files that fit Wick's voice and discipline. Must validate clean against the [agentskills.io spec](https://agentskills.io/specification).
- **Memory schema improvements** — better templates in `memory/`, better instinct examples, better worked dialogues in `KNOWLEDGE.md`.
- **Cross-runtime fixes** — Wick is written for Claude Code, and `AGENTS.md` lets other agent tools load it. We have not tested it in each of them. If you find a runtime where it breaks, a PR with a fix (or even a clear bug report) is welcome.
- **Documentation that catches real confusion** — if a section of the README or `WICK-INTEGRATION.md` produced a misunderstanding for you, an edit that prevents that misunderstanding for the next reader is welcome.

## What contributions are unlikely to land

- **New slash commands** — the 16 we ship are deliberate; adding a 17th has a high bar. Pitch it in an issue first.
- **Voice changes to `CLAUDE.md` / `WICK.md`** — Wick's voice is load-bearing for the product. Voice edits need broad agreement.
- **Telemetry, analytics, or "phone home" features** — incompatible with the privacy stance documented in [`SECURITY.md`](SECURITY.md).
- **Vendor lock-in** — Wick is meant to be portable. PRs that tie Wick to a single runtime get reshaped or declined.

## Before you open a PR

Run the checks CI runs. Catching issues locally is faster.

```bash
node tools/wick-scrub.mjs               # secret scan
node tools/wick-public-readiness.mjs    # internal-vocabulary scan
node tools/wick-identity-audit.mjs      # identity-claim audit
node tools/wick-mirror.mjs --check      # WICK.md matches CLAUDE.md
node tools/wick-selfcheck.mjs           # the tools' own tests
```

`.github/workflows/public-readiness.yml` holds the current list. `wick-path-audit.mjs`, `wick-freshness-audit.mjs` and `wick-decay-audit.mjs` are worth running too if you touched `memory/`.

Validate any new or edited skills against the spec:

```bash
npx skills-ref validate .claude/skills/<your-skill>/
```

(Install skills-ref globally with `npm i -g skills-ref` if you don't have it.)

## PR checklist

- [ ] The checks above pass
- [ ] If you added/edited a skill: `skills-ref validate` passes
- [ ] If you changed `CLAUDE.md` or `WICK.md`: kept the file lean, kept the two identical, and quoted any framework citation
- [ ] If you changed `wick-meta.json`: updated `version` if it's a release, kept `audit_status` honest
- [ ] If you added a new file: included it in the relevant index (e.g. `.claude/skills/README.md`)
- [ ] Wrote a CHANGELOG.md entry under the appropriate version

## Code of conduct

See [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Treat people like you'd want Wick to treat you — with directness, warmth, and zero patience for bad-faith argument.

## Licensing

By contributing, you agree your contribution is licensed under the same MIT license as the rest of Wick. Trademarks (`Wick`, `Agora Dynamics`) remain the property of Agora Dynamics LLC; the trademark notice in `TRADEMARKS.md` covers nominative use vs. derivative branding.

## Questions

Open an issue with the `question` label, or email contact@agoradynamics.dev. We read both.
