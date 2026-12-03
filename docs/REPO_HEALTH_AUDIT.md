# Repository health audit

Date: 2026-11-03. Branch: `arena/9a9199ba-infinite-match`.

This audit answers three questions with evidence: is the repo optimized, does every
feature work, and is the code free of AI-generated tells. Every finding below is either
fixed in this branch or left open with the reason it needs an owner decision.

## Verdict after this branch

| Question | Verdict |
| --- | --- |
| Fully optimized? | Web client yes; repository partly. Runtime is fine, but the tree still carries two Unity projects and a 90 MB art folder. |
| All features working? | Closer. Seventeen defects were found and fixed, most of them on the main gameplay and certification path. The suites that prove it are green. |
| Free of AI tells? | Now yes for the README. It previously advertised power-ups, achievements, characters and time bonuses that did not exist. |

## Defects found and fixed

Each was reproduced before the fix and is covered by a test after it.

### Rules and generation

1. **Weather hazards placed zero cells.** `const hazards = version >= 6 ? a ? b : c : null`
   in `generator.js` had one `:` too many, so `null` won the outer ternary and every
   board shipped `hazards: null`. The newest commit's headline feature did nothing.
2. **The hazard stage was unreachable.** All eight stages were already used
   (`level % 8` 0-7), so `level % 8 === 8` never matched. The cycle is now nine
   levels and hazards own stage 8.
3. **Hazard goals were skipped at generation time.** The objective template built to
   check quality did not include `hazards`, so `validObjectives` rejected the goal.
4. **`objectiveActions` referenced an undeclared `hazards`** and passed raw
   `[r, c, r2, c2]` cells to the frosting, delivery and hazard clearers instead of
   `"r,c"` keys. Goal-aware hints threw `ReferenceError` or `key.split is not a function`.
5. **Frosting progress was `NaN`.** `clearFrosting` returns a count; the caller summed
   `.length` on it, so frosting could never be cleared.
6. **Delivery never cleared.** `applyDeliveryClear` read `result.cleared`, which does
   not exist; clears live on `result.events`. It also discarded the move result, so the
   next objective update threw inside `ownCount`.
7. **Locked-gem boards failed from their second move.** `withLockedGemHits` dropped the
   shield grid, and `simulateLockedGemMove` treats a missing grid as an unreplayable move.
8. **Six overlay certifiers certified nothing.** Jelly, chocolate, liquorice, marmalade,
   frosting and delivery each discarded their working grid between moves, so the
   "fully cleared" check ran against a blank grid and always passed.
9. **Certified boards reported the wrong counters.** `certifyObjectiveLevel` compared
   placement targets against the witness's own running total, so a clearable board could
   be reported incomplete.
10. **Delivery certificates carried no witness,** unlike every other terrain type.
11. **The replay verifier ignored frosting, delivery and hazards.** It validated neither
    grid, carried neither between moves, and never compared `hazardsCleared`. An honest
    win on those boards failed, and a tampered counter was accepted.

### Identity, imports and build

12. **Power-up ids disagreed across four places.** The catalog had 8 ids, the client 10,
    the kingdom granted 2 that did not exist, and the wheel handed out 2 more. There is
    now one `POWERUP_IDS` list in the catalog that everything derives from.
13. **`npm run build` failed on this branch.** `src/server/index.ts` called
    `getTournamentManager()` in four socket handlers without importing it.
14. **Two identifiers were used without imports** where they would throw at runtime:
    `VIP_BENEFITS` in `AccountEconomyService` and `deliveryCount` in `level-service`.
15. **74 lint errors,** all single vs double quotes. Zero now.
16. **`index.html` never linked `styles.css`.** The player shell, coach and every
    `.match-*` rule live there, so the live page had no layout CSS.
17. **Suite fixtures used retired ids** (`bomb`, `rainbow`, `star`), which made 12
    free-server tests fail and hid the real behaviour behind the wrong error.

## Verification

| Check | Before | After |
| --- | --- | --- |
| `npm run build` | exit 2 | exit 0 |
| `npx eslint src --quiet` | 74 errors | 0 |
| Jest | 1 failing test, then 14 after the stage change | 96 suites / 1,565 tests pass |
| Free-server suite | 12 failing | 108 pass, 0 fail |
| Level certification, 198 levels | 49 threw | 0 throw |
| Weather hazard matrix, 8 conditions | 0 boards had hazards | every hazard stage places and certifies |
| Server boot | build did not produce a server | `GET /` 200, level API 200 |

## Still open, with the reason

1. **Two Unity projects remain** (8.6 MB and 115 MB, 13,221 tracked files). Neither is
   built by CI and neither is used by the browser game. They are kept deliberately, not
   because something needs them. Deleting them would remove ~124 MB from the checkout.
2. **`assets/match3/` is 90 MB and 9,384 files** for themed gem art. It is referenced by
   the theme configs and the build scripts; moving it to a CDN or Git LFS needs a
   hosting decision.
3. **Four advisories remain, all in one `minio` chain** (`minio` -> `query-string` ->
   `decode-uri-component`, plus `stream-json`). Everything else is cleared: the count went
   from 25 at the previous commit (`3 high`, `22 moderate`) to 4 (`3 high`, `1 moderate`)
   without a single downgrade. Three `overrides` did the work and none of them
   touch the ORM or the sockets:

   | Override | Clears |
   | --- | --- |
   | `uuid: 11.1.1` | the moderate `uuid` advisory reached through `sequelize` |
   | `minimatch: 11.0.10` | the dev-only `minimatch` / `glob` advisories through Jest and nodemon |
   | `glob: 15.0.0` | the leftover high `glob` advisory |

   The `minio` chain cannot be fixed from here. `minio@8.0.7` is the newest release, and it
   pins `query-string ^7.1.3` (`decode-uri-component ^0.2.2`) plus `stream-json ^1.8.0`.
   The patched `decode-uri-component` 0.5.x is ESM-only and `minio` calls it with
   `require()`, and `stream-json` 3.x deleted the `jsonl/Parser.js` path that
   `minio/dist/esm/notification.mjs` imports, so both overrides were tried and both broke
   the server test suite. `npm audit fix` proposes downgrading `minio` to 7.1.3 and
   `sequelize` to 3.30.0, which breaks the importing code. Fixing this needs an upstream
   `minio` release; until then the exposure is limited to `src/services/open-source-cloud-services.js`,
   which is optional cloud storage, not part of the browser game.
4. **`dist/` is committed** (973 files, 9 MB). It is build output and would normally be
   git-ignored, but the deploy path reads it, so removing it is a deploy change.
5. **`docs/` prose uses 214 en dashes and curly quotes across 42 files.** That is normal
   editorial typography in written documentation, not a code tell, so it was left alone.
   No user-facing UI copy uses them.

## The browser game does not need Unity

The playable web client is `index.html` + `phaser3-game.js` + `styles.css` + `public/`,
served from an explicit allowlist in `src/server/index.ts`. Nothing in that shell
references Unity: zero matches for `Build/`, `WebGL/` or `createUnityInstance` in
`index.html` and `phaser3-game.js`. Gem art falls back to programmatic canvas
rendering, so the browser game does not need the Unity art pipeline either.

The checked-in Unity build was not a build. Every "binary" was a one-line text
placeholder:

| File | Size | Contents |
| --- | --- | --- |
| `Build/Build/WebGL.data` | 142 B | `Unity WebGL Data File` |
| `WebGL/Build/WebGL.wasm` | 35 B | `Unity WebGL WASM File (placeholder)` |
| `WebGL/TemplateData/*.png` | 89-110 B | `# Placeholder for ...` |

Nothing linked to the `/webgl` mount, so no player ever saw them. `create-minimal-webgl-build.sh`
generated them, and six build scripts silently fell back to copying them, which made a
broken build look present.

## Removed

- `downloads/` and `downloads2/`: 942 raw Kenney source packs and 16 zip archives,
  64 MB and 942 tracked files. Nothing referenced them. They duplicated art that is
  already published under `assets/match3/` with its licences in `assets/licenses/`.
- `Build/` and the placeholder binaries in `WebGL/`: 23 files of fake wasm/data/mem/json
  and template images. `WebGL/` keeps its real support files (platform configs, the
  platform selector, and the shared UI/game CSS/JS) because the build scripts copy them.
- `create-minimal-webgl-build.sh`: the generator of those placeholders.
- `.github/workflows/android.yml` and `ios.yml`: both built `unity-refactored` and both
  failed on a missing Unity license.
- The Unity jobs in `optimized-ci-cd.yml`, `ci-cd.yml` and `daily-package-updates.yml`.
  `deploy` and `cleanup` no longer wait on them, so removing the jobs does not change
  when a deployment runs.
- Six `build-webgl*.sh` scripts no longer fall back to the placeholder build. They exit
  with a clear message instead, because a Unity WebGL loader cannot run placeholder files.

Both Unity projects (`unity/` and `unity-refactored/`) are still in the tree. They are
not part of the browser product, and no CI job builds them any more.
