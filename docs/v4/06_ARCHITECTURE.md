# 06 — Technical architecture and migration

## Stack and boundaries
Prefer Phaser + Vite + TypeScript after WebGL benchmark; compare PixiJS and existing Canvas baseline, optional Godot Web only if migration justified. Existing nested `client/` unchanged; create `client-v4/` under package root, choose monorepo only if ADR justifies. Pin package versions/lockfile, no runtime CDN dependencies. Keep V3 runnable via existing server. Avoid introducing a backend for local MVP.

```
client-v4/src/
  core/{clock,commands,eventBus,modeRegistry,save,reward,content,seededRng}
  rules/{combat,quests,progression,inventory,tcg,chess,defense,...}
  scenes/{boot,title,village,adventure,modeLobby,result}
  modes/<mode-id>/{rules,scene,content,tests}
  render/{actorViews,animationDirector,spriteAtlas,pixelFxBridge,camera,lighting}
  audio/{audioDirector,buses,manifest}
  input/{keyboard,touch,bindings}
  ui/{hud,menus,dialogue,accessibility,i18n}
  dev/{fxStudio,combatArena,debugOverlay}
  content/{characters,skills,maps,quests,recipes,modes,fx,loot}
  tests/{unit,contract,integration,e2e,performance}
```
Pure rules no DOM/Phaser/audio/localStorage; dependency injection for clock/RNG/storage. Sim fixed 30Hz, accumulator clamp/catch-up bounded, interpolation renderer; Pinball physics isolated 60Hz+; TCG action sequence not realtime. Input commands validated by phase/resources. UI never mutates sim state. Event bus subscribe once, dispose on scene exit, dedup by eventId. No window global mirrored event double listeners. Actor instance ID separate from character ID and form ID; no ID inferred by string hacks. Event logs versioned and bounded.

## Contracts (implement schema validation)
```
ModeDefinition { id, version, unlock, bundleIds, create(seed, snapshot?), validate(command,state), step(state,ticks), result(state), dispose() }
Command { id, attemptId, tick?, actionSeq?, type, actorId?, payload }
GameEvent { eventId, attemptId, modeId, rulesVersion, seq, tick?, actionSeq?, type, sourceId?, targetId?, payload }
ActorView { instanceId, characterId, formId, position:{x,y}, facing, clip, sockets, alive }
Ability { id, version, cost, cooldownTicks, windupTicks, activeTicks, recoveryTicks, hitMarkers, shape, targeting, effects, fxCues, cancelPolicy }
FxCue { effectId, trigger, anchor, layer, paletteId, durationScale, priority, maxInstances, reducedMotionFallback }
Attempt { id, modeId, seed, contentVersion, rulesVersion, state, status, resultHash }
```
Events include move_started/stopped, cast_started (with planned hit ticks), projectile_spawned/moved/expired, hit_resolved (unique hitId, hpDelta, crit, position), status_applied/expired, actor_spawned/died, boss_telegraph/phase_changed, quest_started/completed, reward_granted, mode_started/finished, card_played/trap_revealed/priority_changed, chess_unit_placed/merged/combat_started/finished. Existing V3 names translated by adapter; no fake windup retroactively. Replay records seed, content/rules versions, ordered commands and hash of canonical state/event log; avoid Date.now/Math.random in rules.

## Save migration
Legacy key `soul-of-meal.save.v2`; read-only backup, create new `soul-of-meal.save.v3` envelope; do not delete old. Map roster IDs, gold/essence/XP, settings, quest completion flags and claimed rewards; legacy in-flight combat/TCG/Chess archive as historical state, return player to safe hub with clear migration note, do not claim unearned rewards. Migration deterministic/idempotent; schema validate, preserve unknown fields in legacy archive; if corrupt recover backup or show export/reset choice. New save has schemaVersion/contentVersion/revision/profile/collection/inventory/quest/village/modes/attempts/ledger/settings. Test clean save, v2 complete/partial/corrupt, repeated migration, quota and reload. No cloud unless separately authorized.

## Asset and rendering pipeline
Manifest id/hash/version/type/URL/size/license/author/approval; bundles core, village, forest, character, mode. Lazy preload on route; progress reflects bytes/tasks; missing required art blocks production, debug fallback allowed. Texture atlas max2048; nearest filter; release textures/sounds/listeners/timers/FX per scene. Dynamic effect buffers bounded and pooled, use GPU texture upload only where needed. Audio sample bus mix, unlock autoplay on user gesture, pause when hidden; licensed original or CC0/appropriate licenses, preserve attribution and font glyph coverage.

## Deployment
Vite build with hashed assets, relative/base URL correct for host, staging static preview, no secrets. PWA only after asset cache versioning, atomic update, offline route fallback, recover save, user update prompt outside battles. CI lint/typecheck/unit/e2e/build/license manifest; GitHub branch and PR, no destructive migration. Rollback via previous build and v2 backup; never assume old client can read new schema. Local-only user data; no telemetry by default.
