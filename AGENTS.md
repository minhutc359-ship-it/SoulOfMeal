# Workspace Agent Entry Point

Project work lives in `Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/`.

Before changing project files, read:

1. [`Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/AGENTS.md`](Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/AGENTS.md) for project invariants and required checks.
2. [`Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/README.md`](Soul_of_Meal_COMPLETE_SPEC_v3/Soul_of_Meal_COMPLETE_SPEC_v3/README.md) for the documentation map, source-of-truth rules and run/test commands.

Treat the nested `AGENTS.md` as the project-specific instruction source. Use v3 documentation for current work; `archive/` is historical reference, not the active specification.

## V4 remake branch only
On `feature/soul-of-meal-v4-remake`, start with `START_HERE.md`, `docs/v4/00_BASELINE_RECONCILIATION.md`, then `CODEX_PROMPT.md` and the live V4 backlog. Reconciliation overrides stale master-specific findings; preserve current V3.2 production behavior, server saves and existing feature work. The V3 invariants and required checks above still apply. Do not merge or deploy to production without owner authorization. Run `node scripts/v4/validate-pack.mjs` before each handoff.
