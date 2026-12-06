# 03 — Combat, character and animation specification

## Adventure action rules (proposed)
Party tối đa 4 Vị Linh, 1 active + 3 standby/assist. Người Kết Vị là protagonist narrative. 5 starter identities giữ ID gốc, tuyển dần qua story. Auto mode optional PvE sau M2. Sim fixed 30Hz, render independent 30/60FPS. Input command có tick/seq, dedup. Movement normalize vector, collision swept/axis slide; target assist chỉ khi player chọn. Skill uses authored shapes (circle/cone/line/projectile), authoritative coordinates and target filters. No hit from render callback.

State: idle → move → windup → active/release → recovery → idle; dash/parry/stagger/dead are gated interrupts. Attack input buffer 4 ticks; combo window 8 ticks near recovery; dash may cancel recovery only when configured. Death overrides all. Initial stamina 100; dash cost 25, invulnerability 5 ticks during 8-tick dash, cooldown 15 ticks; stamina regen 15/s after 0.7s delay. Parry window 4 ticks, only parryable attacks, consumes stamina 15, successful parry stagger 12 ticks. Tune via config. Telegraph dangerous boss ≥18 ticks, visual shape + icon + SFX. Damage base = max(1,floor(ATK*coefficient_bp/10000*100/(100+DEF))); crit seeded, then modifiers/shield/HP clamp. Preserve or explicitly version formula changes.

## Timeline example — Bún Bò
| Action | Windup / active / recovery ticks | Cost/cooldown | Shape / FX |
|---|---|---|---|
| Basic 1 | 5/2/6 | 0 | cone, sword-slash + hit-spark |
| Basic 2 | 5/2/7 | 0 | wider cone, double-slash |
| Basic 3 | 8/3/10 | 0 | heavy-cleave, ground-slam |
| Heavy | 12/3/12 | stamina 15 | blunt-hit, shield break |
| Skill 1 Hỏa Đao Trảm | 8/3/12 | CD 90 ticks | fireball/projectile + flame trail |
| Skill 2 Hỏa Luân | 10/3/15 | CD 150 | ring AoE, fire-ring, burning |
| Ultimate Hỏa Long | 14/32/26 | energy 100, CD 90 minimum | charge, dash, 2 slash hits, flame pillar, explosion, crit number |

Ultimate 72 ticks ~2.4s. Hit markers e.g. 24, 36, 46; sim schedules hits, retimes upstream animation to match. Hitstop 2–4 render frames (presentation only; no sim time or reward change). Energy +8 valid basic hit, +3 on hit received with per-tick caps; no energy from FX. Skill cancel refunds only if explicitly configured pre-release. Hit ID includes battle/attack/target/index, each at most once. Projectiles resolve by sim collision/range/expiry; no ghost hits on dead targets.

## Status / reaction
burn DoT 30 ticks, max 3; wet 90 ticks; slow strongest capped 40%; root blocks movement; stun blocks commands; freeze shorter boss cap; shield absorbs before HP capped 40%; heal-over-time same-caster refresh; taunt target override; curse, haste, poison, bleed, sleep, confusion, charm, petrify, rage optional content gates. Each has source, applicationId, expiry, magnitude, stack rule, immunities and FX lifecycle. Reactions: Fire+Wood burn AoE; Fire+Water vapor; Water+Ice freeze; Water+Lightning chain; Ice+Fire shatter; Wood+Water bloom; Light+Shadow eclipse; Arcane+Shadow void. Consume matching status, pair internal CD 30 ticks per target, cap chain hits 3, reaction cannot trigger itself; no recursive infinite loops. Use five existing elements in M2; add ice/lightning/arcane later under ADR.

## Characters
| Stable ID / name | Identity lock | Skill 1 / 2 / ultimate | FX motifs / role |
|---|---|---|---|
| chr_bunbo_holinh — Bún Bò Hỏa Linh | tóc đỏ cam, hỏa đao, gia vị, khăn đỏ | Hỏa Đao Trảm / Hỏa Luân / Hỏa Long Phá Thiên | fire, melee, fighter |
| chr_pho_lamvu — Phở Lam Vũ | tóc xanh bạc, lụa nước, hơi | Lam Giang / Thủy Ngục / Thiên Hà | water-orb, water-jet, whirlpool, mage |
| chr_goicuon_diepnhi — Gỏi Cuốn Diệp Nhi | tóc xanh, quạt lá, dây leo | Mộc Trói / Hồi Sinh Hoa / Vạn Mộc | leaf-storm, root-snare, healing-bloom, support |
| chr_banhbao_bachngoc — Bánh Bao Bạch Ngọc | trắng kem, mũ bếp, thìa, má hồng | Thánh Khiên / Chấn Địa / Quang Minh | divine-shield, hammer-smash, holy-pillar, tank |
| chr_caphe_davu — Cà Phê Dạ Vũ | tím đen, ánh đồng, motif cà phê | Dạ Ảnh / Hút Hồn / Vực Đêm | dash-strike, dagger-flurry, life-steal, black-hole, assassin |

Expansion roster: Bánh Mì Kim Phong (arcane ranger), Bánh Xèo Lôi Nhi (lightning fighter), Chè Tuyết Linh (ice mage), Bún Chả Viêm Tướng (fire tank), Cơm Tấm Thạch Vũ (wood guardian), Bánh Chưng Mộc Sơn, Trà Sen Thanh Vũ, Xôi Ngũ Sắc, Nem Rán Xích Ảnh, Mì Quảng Hoàng Linh, Bánh Tráng Hắc Vũ, Chè Trôi Nước. 17 total initial roadmap, 30+ long-term. No same moveset clone; each requires role/weakness, unique skill shape, story, recipe, usage in ≥2 modes.

## Forms / sprite contract
T1 Mầm Vị (small spirit) → T2 Thành Linh (base playable) → T3 Thức Tỉnh (skill/passive/weapon change) → T4 Thần Vị (endgame quest). M3 one approved T1→T2 golden sample, expansion forms staged, avoid 4x art scope at start. No paid pulls. Character ID stable, formId separate; portrait, sprite, sockets, loadout, unlock flags.

Mandatory clips: idle 6–8, walk 6–8, run 8, dash 4–6, attack1/2 6–8, attack3 8–10, heavy 8–12, skill1/2 8–12, ultimate 12–24, parry 4–6, hit 3–5, death 6–10, victory 6–10, interact 4–6, spawn 6–10 frames (targets). 4 cardinal directions or mirror side where identity permits; never flip asymmetric text. JSON clip id, frame IDs/durations, pivot foot, hand/weapon/head sockets, loop, hit markers (visual reference only), interrupt priority. Sprite art independent of stock actor. Atlas page ≤2048, padding and no bleeding. Death must release attached FX.

## Boss / enemies
Nấm Lạc Vị (melee pursuit with tell), Tiêu Tinh (ranged cone, reposition), Nấm Vương (spores/dash/vines), Bếp Trưởng (pan arc, destroy 2 stoves to interrupt, fire hazard at low HP). Phase thresholds 70/30%, ordered one-time transitions; if one hit crosses both, handle defined sequence without duplicate. Boss tells have actual collision zones, avoidable; checkpoints/retry reset arena but not duplicate reward. AI states idle/patrol/aggro/chase/windup/attack/recover/retreat/dead; deterministic target ties stable ID, bounded path updates, no overlap through walls.
