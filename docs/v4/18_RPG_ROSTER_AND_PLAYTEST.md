# RPG roster, original media and playtest

## Source and build

- GitHub compare puts the remake merge base at `d40d2b253f1b7141b95f701cf696a61132e064a0`, the current `main` at intake. The unbundled V3.2 art was already present. The V4 entry was a separate client without a character splash collection, summon screen, or music scene controller.
- V4 now restores and verifies the original compressed splash packs with the existing materializer. It bundles the 24 character previews. The HD version of an illustration loads on demand in Điện Vạn Vị.
- Main's `metaProgress.js` remains the draw engine. The guest adapter settles its wallet, pity, duplicates and receipt in one V4 transaction. A server-owned imported wallet is visible in V4 and remains authoritative in the existing account client. This Preview does not expose account draws in V4.
- Scene music uses the original MP3 mapping and crossfade implementation. Login, village, forest, opening, encounters, and boss tracks play after browser interaction. Summon uses the village track and PixelFX animations, with an ordered reveal and a reduced-motion summary. The V4 UI follows the original draw rules and artwork, with newly built presentation.

## Sprite sources

- Sprite Forge `0x0funky/agent-sprite-forge` commit `7c9266a681eb78b0061fe3a497274b4576acf71a`, using Generate 2D Sprite and the existing-frame assembly route. The route doctor verified Pillow, NumPy and FFmpeg and detected host image generation. No image-to-video route was configured.
- Existing Vị Linh, field mobs, Lilia and travel sprites retain their source silhouettes. Existing authored atlases are preferred. Remaining characters use the project's existing portrait rig and pose timings. V4 combat presets by element and role for the 19 additional characters are PROPOSED.
- Five regional boss masters were generated as a transparent design contact sheet with built-in image generation. The input was the existing chapter identities and visual motifs. Each frame was isolated, aligned to the same ground anchor, and packaged in Sprite Forge. They are new draft designs. Existing rigs supply preview and live movement. Fully authored action sets and identity sign-off still require review.
- Boss prompts cover an aquatic serpent and conch, a masked ice lantern guardian, a brass guardian with a storm drum, an eclipse watchman with a bronze keyblade, and a jade vault keeper around a ceramic vessel. Output masters are under `client-v4/src/adventure/bosses/`. PixelFX supplies gameplay effects.
- `node tools/export-sprites.mjs` exports transparent RGBA PNG frames, clip timing and checksums. The base export is available in the V4 workflow artifact. Set `SOM_SPRITE_FORGE` to a local checkout of the pinned skill to run its additional strict assembly and create per-actor atlases. The preview uses the original atlases or the matching rigs as sources. Export covers the 24 Vị Linh, 12 bestiary entries, Lilia and the Hỏa Linh travel variant.
- The local strict assembly completed for all 38 entries and emitted 2,715 PNG frames. All frames were RGBA at 160×160, with content and transparent padding on every edge. Sprite Forge records `needs-visual-review` for the packages. The old Bếp Trưởng source passed its strict eight-frame validator and still carries the pre-existing identity and rights review notices.

## Playtest charter

Check the first session on desktop and mobile, whether players can see the original art and learn the identity and actions of a Vị Linh, and whether collecting a character leads back into a working combat loop. Compare an untouched V4 profile with a migrated V3.2 profile. Drive real controls, capture state and screenshots, and separate simulation coverage from browser observations. Browser UAT Analyst supplies the charter and evidence format. Develop Web Game supplies the short input, observe, and retest loop.

| Mode | Observation and verification |
| --- | --- |
| Hub and collection | Prior V4 hid its existing art in the legacy asset tree. The Preview now shows lead splash art and separate Vị Linh / Triệu hồi entry points. Browser checks 24 entries, HD load, sprite pixels, keyboard focus, small layouts and actual MP3 requests. |
| Adventure | Users retain one active objective and the existing campaign progress. The same identities now appear in combat, exploration and the bestiary. Browser verifies walking, puzzle completion, reload, both Dạ Vũ branches and boss HUD. Simulation covers seven encounters, reward settlement and replay stability. |
| Gacha | Original three banners and odds. Browser confirms ten cards in order, cost, history and reload. Tests cover duplicate requests, server-owned wallet isolation, and battle with a Vị Linh that previously only appeared on main. |
| Practice and Boss Challenge | Existing timing maps leave combat simulation independent of sprite motion. Browser exercises aiming, pause, phase HUD, replay and abandoning a rewarded attempt. |
| Survival | Auto attacks, movement, XP and timer pause remain covered. The added Vị Linh inherit existing archetypes. Comparative balance with the expanded roster is open. |
| Defense and Pinball | Browser checks placement, upgrade, touch and launch. Node tests cover full wave outcome and repeatable pinball physics. |
| Garden, Cooking, Fishing and Restaurant | Browser checks planting, harvest, recipes, catches and offline service. Node tests cover inventory settlement and save failures. |
| Effects gallery | One asset source from the pinned PixelFX catalog. Browser confirms effects actually paint pixels. Contact sheets still exercise all 244 entries. |

Release QA still needs manual art sign-off, physical-device performance and full playthrough balance. TCG and Auto Chess are part of the existing main client and are outside the currently playable V4 mode list.
