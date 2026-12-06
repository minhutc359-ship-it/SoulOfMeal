# 11 — V4 proposed decision register

V3 register D-001–D-017 approved as prototype baseline. New requests support remake design but not explicit approval of every numerical or technical choice. Mark PROPOSED until owner confirms; record approver/date/evidence, impact, rollback. Codex can implement reversible prototypes in separate branch under these assumptions; irreversible migration, real money, online deployment require separate authority.

| ADR | Proposal | V3 relation | Gate |
|---|---|---|---|
| V4-001 | 22-mode shared hub, Adventure narrative | extends D-017 | playtest M3/M4 |
| V4-002 | action combat, active1 + standby3, auto optional | supersedes D-005 if approved | M2 playtest |
| V4-003 | Phaser/Vite/TS candidate, WebGL after benchmark | preserves D-001 | G0 |
| V4-004 | PixelFX pinned hybrid, 244 registry | extends D-002/014 | G1/license |
| V4-005 | 4 forms, 5→8 elements, 30+ long-term | extends D-017 | scope/art/balance |
| V4-006 | local save v3, atomic rewards, backup | extends D-003 | migration tests |
| V4-007 | no monetized gacha / paid random rewards | preserves D-011 | legal QA |
| V4-008 | TCG existing baseline, expanded effect grammar | preserves D-007/008 | G7 |
| V4-009 | Auto Chess finite pool, full bot tournament | extends D-009/010 | G7 |
| V4-010 | independent mode stats, shared cosmetics/rewards | preserves invariant | economy sim |
| V4-011 | local PvE only, no cloud/PvP until separate approval | preserves D-004 | release scope |
| V4-012 | audio sample buses, reduced motion, mobile safe areas | preserves D-012/013/015/016 | G10 |
| V4-013 | pinball no wagering; unlimited practice, capped rewards | new | G4/economy |
| V4-014 | PWA offline versioned cache only after stability | extends D-003 | G10 |

For each ADR create record context, alternatives, selected option, tradeoffs, compatibility, proof, rollback, approval status. Never overwrite V3 decision documents.
