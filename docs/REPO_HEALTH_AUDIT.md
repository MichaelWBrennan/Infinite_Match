# Repository health audit

Date: 2026-11-03. Branch: `arena/9a9199ba-infinite-match`.

This audit answers three questions with evidence: is the repo optimized, does every
feature work, and is the code free of AI-generated tells. Each finding below is
either fixed in this branch or listed as a decision for the owner.

## Verdict

| Question | Verdict |
| --- | --- |
| Fully optimized? | No. The web app is fast, but the repository is not: 29,364 tracked files, a 95 MB pack, four copies of the Unity project, and 940 MB of duplicated art. |
| All features working? | Not before this branch. Five real defects were found, three of them on the main gameplay path. All five are fixed and covered by tests. |
| Free of AI tells? | Mostly. There are no "delve into" style phrases, no emoji headings in the docs, and no AI commit trailers. The one clear tell is a README whose feature list disagrees with the code. |

## Defects found and fixed

Each defect was reproduced before the fix.

1. **Weather hazards placed zero cells.** In `src/services/levels/generator.js`,
   `const hazards = version >= 6 ? weatherHazardStage ? ... : ... : null` has an
   arity mistake: the second ternary has no `:` branch, so `null` is the value of
   the outer `else`. Every board therefore shipped `hazards: null`, and the
   `clear-weather-hazards` objective could never appear. This was the headline
   feature of the newest commit ("Add board hazards for all weather types").
2. **Goal-aware hints crashed on frosting, delivery, and hazard boards.**
   `objectiveActions` passed raw `action.cells` (flat `[r, c, r2, c2]`) to
   `applyFrostingClear`, `applyDeliveryClear`, and `applyWeatherHazardClear`,
   while every other terrain path passed normalized `"r,c"` keys. Result:
   `TypeError: key.split is not a function`. This also failed
   `procedural-levels.test.ts`, which the suite caught.
3. **`objectiveActions` referenced an undeclared `hazards`.** The parameter was
   missing from the signature, so hint priority for hazard goals would have thrown
   a `ReferenceError`.
4. **`delivery` levels had no witness in their certificate.** `certifyDeliveryBoard`
   omitted `witness` from its return value, unlike every other terrain certifier.
   `certifyObjectiveLevel` spreads that proof, so delivery levels returned a proof
   with no witness and no score-based fallback.
5. **Two identifiers were used without being imported**, which throws at runtime:
   `VIP_BENEFITS` in `AccountEconomyService.js` (VIP lives top-up) and
   `deliveryCount` in `level-service.js` (verified-delivery quality field).

`npm run build` also failed outright on this branch: `src/server/index.ts` called
`getTournamentManager()` without importing it. All four tournament socket handlers
would have thrown on first use.

## Verification after the fixes

| Check | Result |
| --- | --- |
| `npm run build` (level client + `tsc`) | exit 0 (was exit 2) |
| `npx eslint src --quiet` | exit 0, 0 errors (was 74) |
| Jest | 96 suites, 1,557 tests, all pass (was 1 failing test) |
| Server boot (`NODE_ENV=development`) | `GET /` 200, `GET /api/levels/1` 200 |
| Weather hazard matrix, 8 conditions x 60 levels | 480 boards generated, 0 failures |

## Open problems, not fixed

These need a product decision, not a patch.

1. **Kingdom milestones grant power-ups that do not exist.**
   `MILESTONE_REWARDS` and `KINGDOM_LEVEL_MILESTONES` grant `hammer` and `shift`,
   but `ITEM_CATALOG` (the catalog the inventory and purchase paths validate
   against) contains only `blast, ray, prism, bolt, facet, mark, nova, spectrum`.
   In the free server these grants write to `powerups` without validation.
2. **The free server's suite has 12 failures.** `server/test/battlepass.mjs`,
   `kingdom.mjs`, and `powerups-endless.mjs` still use the retired ids `bomb`,
   `rainbow`, `hammer`, and `shift`. The tests and the catalog disagree about what
   the power-ups are called.
3. **The README sells features the code does not have.** The "Power-ups" section
   lists Bomb, Rainbow Gem, Lightning, Target Gem, Diamond, and Star; the catalog
   ships none of those names. "Special Events" promises tournaments, community
   challenges, and celebration events. The "Implementation status" section at the
   top is honest; the marketing sections below it are not, and they are what a new
   contributor or player reads.
4. **Repository weight.** 29,364 tracked files. `unity/` and `unity-refactored/`
   both exist (12,738 and 433 files). `downloads/` and `downloads2/` hold 942 raw
   Kenney source packs, which duplicate `assets/match3` (9,384 files) and compressed
   `.zip` copies of the same art. Ten root-level `build-*.sh` scripts overlap. The
   `.git` pack is 95 MB and the checkout is 332 MB.
5. **37 dependency advisories** (28 moderate, 8 high, 1 critical). Fixing them
   requires breaking upgrades (`minio`, `sequelize`), which is why the CI audit job
   fails.
6. **Typography in prose.** 214 en/em dashes and curly quotes across 42 files.
   Most are in `docs/`, in prose, which is ordinary; written text normally uses
   em dashes. They are not present in user-facing UI copy, which uses plain
   hyphens and straight quotes.

## Scope note

This branch is not descended from `main`. It was cut from
`arena/eb4f6a91-infinite-match` at `c197d3ad8`, which is a single squashed import
of the whole tree. `main` now contains the seven player-experience bets
(game feel, kingdom payoff, play flow, This week, fair loss, reward receipts,
first-play coach). None of those files exist here. Merging this branch into `main`
as-is would delete them and revert seven merged features. The five defect fixes
above are independent of that and can be cherry-picked.
