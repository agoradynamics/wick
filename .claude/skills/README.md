# Wick Skills

*Updated: 2026-11-18 · first written 2026-04-20*

Skills are on-demand procedures Wick can use without adding them to the main prompt. Twelve ship in this folder.

## Index

| Skill | When to use |
|---|---|
| `wick-consolidate-memory` | Monthly memory hygiene — flag duplicates, stale facts, conflicts |
| `wick-simplify` | Review code for reduction — dead code, duplication, over-abstraction |
| `wick-code-review` | Code/PR review through Wick's 5 gates, severity-classified |
| `wick-security-review` | Security-focused review — OWASP Top 10 + agentic-specific threats |
| `wick-tldr` | Faithful summarization with flagged omissions |
| `wick-red-team` | Adversarial critique of a plan (inverse of `/steelman`) |
| `wick-base-rate` | Force base-rate reasoning before a probability estimate |
| `wick-research` | Structured research with CRAAP test and source hierarchy |
| `wick-catalog` | Extract structured fields from a source and save a queryable record to `memory/catalog/` |
| `wick-changelog-summary` | Produce a one-paragraph narrative from a CHANGELOG.md version entry — for release notes, blog posts, social copy |
| `wick-migrate` | Make an agent fully portable between machines — consolidate host auto-memory into `memory/`, disable the shadow, relativize paths (see `PORTABILITY.md`) |
| `wick-automate` | Spot a task repeated often enough to automate, and propose a program or a skill for it. Proposes; builds nothing on its own |

## Relationship to slash commands

Wick's 16 slash commands (`/reflect`, `/calibrate`, `/decide`, `/learn`, `/review`, `/status`, `/premortem`, `/steelman`, `/frame`, `/doubt`, `/forget`, `/audit`, `/evolve`, `/promote`, `/checkup`, `/sync`) ship as `.claude/commands/*.md` files — they appear in Claude Code's `/` autocomplete menu. Through v1.9.1 their definitions were also repeated inside `CLAUDE.md`; from v2.0.0 that file only lists their names, and a tool with no command menu reads the command's file.

Skills are **on-demand**. Claude Code lists each skill's name and description so the model knows it exists, and reads the body only when the skill is used.

## Format — the Agent Skills spec

Every skill is a **directory** named after the skill, containing a `SKILL.md` file with YAML frontmatter. A markdown file placed directly in `.claude/skills/`, outside such a directory, is not a skill. The format follows the [agentskills.io specification](https://agentskills.io/specification), and CI (`.github/workflows/validate-skills.yml`) runs `skills-ref validate` on every skill for each pull request or push to `main` that changes this folder.

```
.claude/skills/
  ├── wick-consolidate-memory/
  │   └── SKILL.md
  ├── wick-simplify/
  │   └── SKILL.md
  └── ...
```

Each `SKILL.md` frontmatter:

```markdown
---
name: skill-name               # Required. Must match the parent directory name.
description: What this skill does and when to use it. Max 1024 chars.
license: MIT                   # Optional. The shipped skills use MIT.
compatibility: Claude Code     # Optional — only if environment requirements exist.
---

# Skill Name

Instructions for what Wick does when invoked.
```

## Adding your own skills

1. Create a new directory under `.claude/skills/` named `your-skill-name` (lowercase, hyphens allowed, no leading/trailing hyphen).
2. Inside it, create `SKILL.md` with the required `name:` (matching directory name) and `description:` fields.
3. Write the instructions in Wick's voice (direct, framework-grounded, humility-disciplined). Reference `KNOWLEDGE.md` for framework citations.
4. Optional: add a `scripts/`, `references/`, or `assets/` folder inside your skill directory for scripts, extended docs, or templates — see the spec for conventions.
5. Validate with `skills-ref validate .claude/skills/your-skill-name` if you have the ref library installed.

Examples of domain-specific skills you might add:
- `wick-spec-review` — review a product spec
- `wick-interview-prep` — structured interview question drills
- `wick-postmortem` — after-the-fact incident analysis
- `wick-regulatory-check` — compliance review for your specific framework

See `../../WICK-INTEGRATION.md` §7 "Extending Wick" for patterns.
