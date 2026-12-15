# Soul of Meal V4 · Asset register for this preview

| Identifier | Source and use | Review |
|---|---|---|
| home/feast.png | Transparent logo and icon sheet made for this game with OpenAI image generation, based on the supplied Soul of Meal art direction. CSS selects the logo, map, tower, cards, crown, gem and bao regions. | Owner art approval pending |
| strategy/duel.jpeg | Key art uploaded for this project, file 847CF03A-FF8B-485A-85FB-7792F20FB25D.jpeg. Used for the TCG entry backdrop. | Confirm publication rights before release |
| adventure and home | Existing original scenes, atlases, portraits, effects and ultimate illustrations in client/assets. The adventure renderer uses poses and event times from this project. | Prior rights and identity review still required |
| core/handheld.ts | Original short tones synthesized in the browser. Existing impact samples are layered separately. | New cues for this game |
| music/*.mp3 | Eight original arrangements generated from the score in tools/handheld_score.py. Voices, instruments and percussion synthesized from oscillators and filtered noise. No third-party music or samples used for these tracks. | Balance and listening review pending |
| Nunito Variable | Bundled from @fontsource-variable/nunito. | SIL Open Font License 1.1 in Nunito-OFL.txt |
| PixelFX | Existing pinned effects package. | See PixelFX-LICENSE.txt and PixelFX-NOTICE.md |

The project's original classic music, art and voice rights remain subject to their existing provenance. This is a local evaluation build.

## Handheld score

| Scene ID | Vietnamese title |
|---|---|
| login | Đèn lồng đêm hội |
| village | Chợ sớm Khởi Vị |
| forest | Lời thì thầm của lá |
| adventure | Qua miền hương vị |
| adventure_battle | Bếp lửa giao tranh |
| epic_boss_battle | Vạc đồng thức giấc |
| tcg | Ván bài dưới trăng |
| chess | Khai cuộc hoàng kim |

The originals are stereo MP3 at 32 kHz and 96 kbps. Rebuilding is optional and needs Python 3, NumPy, SciPy and ffmpeg with libmp3lame.
