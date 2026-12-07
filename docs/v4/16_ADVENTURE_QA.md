# Adventure QA · 2026-12-08

Baseline commit `210a576fedc7f49a388845972adf8218d24cb4a1` on `feature/soul-of-meal-v4-remake`.

## Methods applied

| Repository and procedure | Application |
| --- | --- |
| Trail of Bits mirror of [Develop Web Game](https://github.com/trailofbits/skills-curated/blob/6d05be4889017b06fb15069f371afd220daffb62/plugins/openai-develop-web-game/skills/openai-develop-web-game/SKILL.md) | Ran the supplied Playwright loop before and after the changes with the same Chapter II save. Captured screenshots, checked visible game state between actions, and inspected browser errors. A scratch adapter supplied the save and read the DOM. |
| Microsoft's [Browser UAT Analyst](https://github.com/microsoft/cat-agent-skills/blob/main/submissions/browser-uat-analyst/SKILL.md) | Reproduced HUD, keyboard, and chapter continuity defects through the game's own UI. Replayed them on desktop and emulated mobile Chromium. |
| [Quest Narrative Coherence](https://github.com/fcsouza/agent-skills/blob/main/skills/quest-narrative-coherence/SKILL.md) | Compared the story brief, dialogue, prompts, quest gates, and reward receipts. Traced each chapter's resolution into the next destination and checked both Dạ Vũ outcomes. |

## Browser findings

| Scenario | Baseline observation | Fix verified |
| --- | --- | --- |
| Bếp Trưởng Hỏa Diệm appears in wave two at 320×568 | The boss panel began at y=101 and intersected the active Vị Linh panel, which ended at y=120. | Boss details occupy their own row, starting at y=126 in the same scenario. Vị Linh vitals, the phase cue, and the round remain readable. Coverage includes 390×740 and 740×390. |
| Solve Van lò with a keyboard | Pressing Enter on Khóa than disabled that button and moved focus to the document body. | Focus moves to the next available action. A wrong sequence restores focus to the first button. The correct sequence unlocks Bếp thiêng. |
| Return to Chapter I after completing it | The persistent heading still said Bắt đầu hành trình. | It says Tiếp tục hành trình. The journal supports returning to cleared regions and replaying the opening or ending. |
| Continue Chapter VII after either Chapter VI decision | Verified as a continuity requirement. | Both choices persist through reload and select the matching greeting in Di Tích Vạn Vị. |

## Chapter continuity

| Chapter | Reviewed connection |
| --- | --- |
| I · Làng Khởi Vị and Rừng Nguyên Liệu | Opening establishes the Thất Vị event. The forest clue, recipe, and meal resolve the first chapter and unlock Hỏa Thành. |
| II · Hỏa Thành Cố Đô | Lilia welcomes the party. Bếp Trưởng remembers teaching Hỏa Linh to season broth. The coal record identifies the shipment toward Lam Giang. |
| III · Lam Giang Thủy Quốc | Dialogue confirms the ferry passengers reach shore after the bridge opens. The horn released by Thủy Xà contains the delivery note for Bạch Tuyết Sơn. |
| IV · Bạch Tuyết Sơn | The ending confirms the keeper is rescued. The warehouse log points to the generator at Lôi Vực. |
| V · Thiên Không Lôi Vực | The puzzle disconnects the bridge circuit. The battle stops the separate generator, leaving a lead toward Dạ Vực. |
| VI · Dạ Vực Vô Vị | Recover Dạ Vũ's memory, obtain access to the core, and carry the selected Dạ Vũ outcome to Chapter VII. |
| VII · Di Tích Vạn Vị | The record explains why people stored memories in linh thạch. The final dialogue resolves the consequences of returning those memories and leads to the replayable Bữa cơm Vạn Vị. |

The content test checks that the six mechanism clues name every visible action in the order the engine accepts and that the answer uses each action once. The campaign test drives all seven boss encounters in the simulation, verifies unlock gates and replay hashes, and checks save retries and duplicate rewards. Browser tests interact with selected checkpoints through the shipped interface.

## Verification

- V4 typecheck, 36 Node tests, 36 Playwright cases on desktop and emulated mobile Chromium, and the production build passed. The V4 plan validator checked 52 tickets and 244 effects. The V3 manifest validator checked 940 entries.
- Two extra headless WebKit checks at 320×568 confirmed that the Van lò puzzle transfers focus on Enter and that the wave-two boss panel clears the party vitals. Neither run recorded a browser error.
- Playwright captures `boss-hud-320.png` and `adventure-puzzle.png` in `client-v4/test-results/`. The remake workflow uploads that folder as `soul-of-meal-v4-qa`.
- Physical iOS and Android play, difficulty tuning, regional art approval, and the side quests in M9-02 are still open.
