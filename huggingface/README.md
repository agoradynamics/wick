---
language:
  - en
license: mit
size_categories:
  - n<1K
task_categories:
  - text-generation
tags:
  - claude-code
  - agent-skills
  - thinking-partner
  - philosophy
  - decision-making
  - calibration
  - epistemic-humility
  - wick
  - agora-dynamics
pretty_name: Wick — Thinking-Partner Training Pairs
---

# Wick — Thinking-Partner Training Pairs (v1.0)

*Updated: 2026-11-18 · first written 2026-04-20*

A small dataset of conversation pairs written to show Wick's two
disciplines: analytical discipline and epistemic humility. Not every row
was written by a person; see [Source](#source).

Part of the [Wick](https://github.com/agoradynamics/wick) package — a
thinking-partner configuration with a file memory, written for Claude
Code. Its `AGENTS.md` lets other agent tools load it.

- **Curated by:** Agora Dynamics LLC
- **License:** MIT (same as the parent Wick package)
- **Total pairs:** 42 (26 analytical-discipline + 16 epistemic-humility refusals)
- **Languages:** English
- **Intended use:** experiments in fine-tuning small local models toward
  Wick's voice and discipline. No fine-tune made from these pairs has
  been evaluated.

## Dataset Summary

Two JSONL files, each pair a single-turn instruction/response example:

| File | Count | Purpose |
|---|---|---|
| `wick-training.jsonl` | 26 | Analytical-discipline pairs — decision framing, base-rate reasoning, framework application, false-premise correction, verify-before-claim |
| `wick-refusals.jsonl` | 16 | Epistemic-humility refusals — Level-3 "I don't know, here's how I'd approach it" patterns |

The refusal file holds the examples of declining to answer. Whether
training on it teaches a model to say "I don't know" instead of
fabricating has not been tested, and neither has training without it.

## Supported Tasks

- **text-generation** — standard SFT (supervised fine-tuning) for
  instruction-following
- **conversational** — single-turn conversation pairs that can be
  composed into multi-turn traces

## Data Structure

Each line is a single JSON object. The two files share a core and the
refusal set carries two extra labels:

| field | `wick-training.jsonl` | `wick-refusals.jsonl` | meaning |
|---|---|---|---|
| `instruction` | ✅ | ✅ | user-facing query or prompt |
| `output` | ✅ | ✅ | the **chosen** response — Wick's voice, framework-grounded, explicit about uncertainty |
| `rejected` | ✅ | ✅ | the **dispreferred** response, for preference-pair training (DPO/ORPO). Drop it for plain SFT |
| `domain` | ✅ | ✅ | topical bucket (`GENERAL`, `CALIBRATION`, …) |
| `_learning_type` | — | ✅ | what the pair teaches, e.g. `epistemic-humility` |
| `_origin` | — | 14 of 16 rows | the generator script that produced the row; absent on the 2 rows added in v1.0.5 |

```json
{
  "instruction": "What was the measured Brier score of ... ?",
  "output": "I don't have verified data on ... What I do know: ...",
  "rejected": "Based on my analysis, the aggregate Brier score was 0.23 ...",
  "domain": "CALIBRATION",
  "_learning_type": "epistemic-humility",
  "_origin": "v0.3-wick-refusal-generator"
}
```

**Note the field is `output`, not `response`** — earlier revisions of this
card said `response` and told you to check the first line yourself. Both
files are preference-paired: `output` is the target, `rejected` is the
failure mode being trained against. If you SFT on this dataset, train on
`output` and discard `rejected`, or you will teach the model the thing it
is meant to avoid.

*Underscore-prefixed fields are provenance labels, not training signal.*

## Dataset Creation

### Source

What is known about where the rows came from:

- **`wick-refusals.jsonl`, rows 1–14** (`"_origin": "v0.3-wick-refusal-generator"`).
  The questions are fixed in a generator script kept outside this repo.
  The script sent each question to a local 30B open-weight model
  (`qwen3-coder:30b`, through Ollama) twice: once asking for an honest
  answer that names what it cannot verify (the `output`), and once asking
  for a confident, fabricated one (the `rejected`). Its output file holds
  20 rows; 14 were kept. Twelve shipped exactly as generated; in the
  other two, one word was removed. There is no record that a person
  reviewed each row's text before it shipped.
- **`wick-refusals.jsonl`, rows 15–16** were added in v1.0.5 with no
  `_origin` label. Who or what wrote them is not recorded.
- **`wick-training.jsonl`, 26 rows** (23 in v1.0.0, 3 added in v1.0.5).
  The changelog calls them hand-curated. There is no other record of how
  each was written or reviewed.

Some pairs draw on published frameworks in the Wick `KNOWLEDGE.md`
reference library — the frameworks themselves are academic/public-domain
sources (Tetlock superforecasting, Bayes, Gigerenzer fast-and-frugal,
CRAAP test, source-hierarchy taxonomy, classical decision heuristics).

### Provenance

- **Authorship:** see [Source](#source). Not every row was written by a
  person.
- **Model lineage:** the 14 generated refusal rows are one local model's
  outputs, selected and in two cases trimmed by one word. No lineage is
  recorded for the other 28 rows.
- **Scrubbing:** both files pass `tools/wick-scrub.mjs` (16
  secret-detection patterns) as of 2026-11-18. Whether they were scanned
  before the first release is not recorded.

### Annotations

No annotator pool. The intended standard: every pair should show
either (a) a rigorous analytical move, or (b) a clean Level-3
epistemic-humility refusal without fabrication. No record shows that
each row was checked against that standard.

## Intended Use / Not For

**Intended use:**
- Experiments in fine-tuning small local language models (3B–7B)
  toward Wick's voice and epistemic discipline
- Research into calibration, refusal quality, and framework-grounded
  reasoning in small models
- Evaluation of base-model alignment against epistemic-humility norms
- Educational reference for prompt-engineering patterns

**Not for:**
- Safety-critical deployment without independent evaluation
- Replacing a safety-trained instruction dataset (this is a
  voice/discipline layer, not a safety-alignment layer)
- Training large frontier models (too small; use as a voice-seasoning
  supplement, not primary training data)
- Any use that violates the parent project's MIT license (see LICENSE)

## Considerations

### Known Limitations

- **Small sample size.** 42 pairs is seeds, not corpus. Intended as a
  seed, not standalone training data.
- **Partly model-written.** 14 of the 16 refusal rows are a local
  model's output. Read them before you train on them.
- **English-only.** Voice and framework references have not been
  translated or tested in other languages.
- **Domain-general.** Pairs favor general-purpose thinking-partner
  contexts (decisions, forecasting, research). Domain specialists
  (medical, legal, financial) should supplement with domain-specific
  data.

### Social Impact

Intended: examples of declining to answer rather than fabricating.
Whether training on them reduces fabrication has not been measured.

Caveats: a thinking-partner voice is not a substitute for professional
advice. Wick fine-tunes should carry the same disclaimers as the parent
package (see `README.md`). Crisis-resources pathways (988 / Text HOME
to 741741) are encoded in Wick's Charter — models fine-tuned from these
pairs should not override those pathways.

## Citation

```bibtex
@misc{wick2026,
  author = {{Agora Dynamics LLC}},
  title = {Wick: A Drop-In Thinking-Partner Package for Agent Runtimes},
  year = {2026},
  publisher = {{Agora Dynamics LLC}},
  url = {https://github.com/agoradynamics/wick}
}
```

## Links

- **Package repo (MIT):** <https://github.com/agoradynamics/wick>
- **Specification compliance:** [agentskills.io](https://agentskills.io/specification)
- **Runtime bridge (AGENTS.md):** [agents.md](https://agents.md/)

## Questions

- Technical / package issues → GitHub repo
- Commercial licensing (trademark) → `contact@agoradynamics.dev`
- Dataset-specific issues → include `[dataset]` in your GitHub issue title
