# V4 Adventure and festival preview

**Scope** Development preview requested for the remake branch. It contains the V4 profile, Chapter I adventure, combat practice, five-wave village defense and the Hỏa Linh pinball table.

## Build and verify

Vercel uses the root vercel.json on feature/soul-of-meal-v4-remake. Its install command uses npm ci with the V4 lockfile and dev dependencies. The output is the nested client-v4/dist. The preview root serves the V4 title. Development tools have separate Vite entry pages and are absent from this output.

Run typecheck, the 20 Node tests, the 12 Chromium browser scenarios and npm run build from the nested client-v4 directory. From repository root, run node scripts/v4/validate-pack.mjs. The two workflows keep the existing V3.2 suite and add V4 artifacts.

## Compatibility and rollback

V4 continues to use the versioned local envelope. Progression fields and mode counters are additive. The production branch is main. Roll back the remake preview by redeploying its prior verified deployment through the Vercel project. This branch has its own output-directory setting. Review that setting before promoting any future candidate to production.

The preview uses original media already in the repository and keeps PixelFX attribution. It carries the prior sprite review flags. The dedicated benchmark and FX Studio remain available under the development server. Device profiling, remaining mode acceptance and owner art review are release criteria.
