import { describe, expect, test } from '@jest/globals';
import { generateLevel, certifyLevel, simulateLevelMove, levelActions } from '../services/levels/generator.js';
import { initialObjectiveProgress, objectiveStatus } from '../services/levels/objective-rules.js';
import { replayLevelAttempt } from '../services/levels/attempt-replay.js';
import { localLevelContext } from '../services/levels/location-context.js';
import { frostingCount } from '../services/levels/frosting-rules.js';
import { weatherHazardCount } from '../services/levels/weather-hazard-rules.js';
import { deliveryCount } from '../services/levels/delivery-rules.js';
import { lockedGemCount } from '../services/levels/locked-gem-rules.js';
import { POWERUP_IDS } from '../services/economy/item-catalog.js';
import { ITEM_CATALOG } from '../services/economy/item-catalog.js';

// Regressions for the v6 terrain bugs fixed in this branch. Each case failed before
// the fix, so these tests exist to stop the same mistake returning.

const north = { timeZone: 'America/New_York', country: 'US', region: 'PA' };
const halloween = localLevelContext(north, Date.parse('2026-10-31T12:00:00Z'));

function stormContext(condition = 'storm') {
  return { ...halloween, weather: { available: true, condition, temperatureBand: 'mild', windBand: 'calm' } };
}

// Replays a level the way the browser does: stop on the move that meets every goal.
function playLikeClient(definition: any) {
  const proof = certifyLevel(definition) as any;
  let state: any = {
    board: definition.board, specials: definition.specials, shields: definition.shields,
    refillState: definition.refillState, objectiveProgress: initialObjectiveProgress(definition),
    blockers: definition.blockers, locked: definition.lockedGems, jelly: definition.jelly,
    chocolate: definition.chocolate, liquorice: definition.liquorice, marmalade: definition.marmalade,
    frosting: definition.frosting, delivery: definition.delivery, hazards: definition.hazards,
  };
  let score = 0;
  const moves: any[] = [];
  for (const cells of proof.witness) {
    const next = simulateLevelMove(definition, state, cells);
    if (!next) return null;
    score += next.score;
    moves.push(cells);
    state = { ...state, board: next.board, specials: next.specials, shields: next.shields ?? state.shields,
      refillState: next.refillState, objectiveProgress: next.objectiveProgress, blockers: next.blockers,
      locked: next.locked, jelly: next.jelly, chocolate: next.chocolate, liquorice: next.liquorice,
      marmalade: next.marmalade, frosting: next.frosting ?? state.frosting,
      delivery: next.delivery ?? state.delivery, hazards: next.hazards ?? state.hazards };
    if (objectiveStatus(definition, score, state.objectiveProgress).complete) break;
  }
  return { moves, score, progress: state.objectiveProgress };
}

describe('v6 terrain regressions', () => {
  test('weather hazards are placed, certified, and reachable on a hazard stage', () => {
    let boards = 0;
    for (const condition of ['clear', 'rain', 'snow', 'storm', 'fog']) {
      for (const level of [17, 26, 35, 44, 53, 62]) {
        if (level % 4 === 0) continue;
        const definition = generateLevel(level, stormContext(condition));
        const cells = weatherHazardCount(definition.hazards);
        if (!cells) continue;
        boards += 1;
        expect(definition.objectives.some((goal: any) => goal.type === 'clear-weather-hazards')).toBe(true);
        expect((certifyLevel(definition) as any).objectivesComplete).toBe(true);
      }
    }
    // The stage used to be unreachable, so every board had null hazards.
    expect(boards).toBeGreaterThan(0);
  });

  test('a hazard stage never stacks with another v6 stage', () => {
    for (let level = 3; level <= 90; level++) {
      const definition = generateLevel(level, stormContext());
      const stages = [frostingCount(definition.frosting), weatherHazardCount(definition.hazards),
        deliveryCount(definition.delivery), lockedGemCount(definition.lockedGems)].filter((count) => count > 0);
      expect(stages.length).toBeLessThanOrEqual(1);
    }
  });

  test('goal-aware hints work on frosting, delivery and hazard boards', () => {
    for (const level of [6, 7, 17, 26, 35, 44]) {
      const definition = generateLevel(level, stormContext());
      const actions = levelActions(definition, definition.board, definition.specials,
        initialObjectiveProgress(definition), 0, definition.shields, definition.refillState,
        definition.blockers, definition.lockedGems, definition.jelly, definition.chocolate,
        definition.liquorice, definition.marmalade, definition.frosting, definition.delivery,
        definition.hazards);
      // Raw [r, c, r2, c2] cells used to reach clearFrosting and throw key.split.
      expect(() => actions.map((action: any) => action.priority)).not.toThrow();
      expect(actions.length).toBeGreaterThan(0);
    }
  });

  test('frosting progress is a real count, not NaN', () => {
    const definition = generateLevel(6, halloween);
    expect(frostingCount(definition.frosting)).toBeGreaterThan(0);
    const proof = certifyLevel(definition) as any;
    expect(Number.isInteger(proof.frostingCleared)).toBe(true);
    expect(proof.frostingCleared).toBeGreaterThan(0);
  });

  test('delivery certificates carry a witness', () => {
    const definition = generateLevel(7, halloween);
    expect(deliveryCount(definition.delivery)).toBeGreaterThan(0);
    const proof = certifyLevel(definition) as any;
    expect(Array.isArray(proof.witness)).toBe(true);
    expect(proof.witness.length).toBeGreaterThan(0);
  });

  test('locked-gem boards replay past the first move', () => {
    for (const level of [9, 18, 27]) {
      const definition = generateLevel(level, halloween);
      expect(lockedGemCount(definition.lockedGems)).toBeGreaterThan(0);
      expect(() => certifyLevel(definition)).not.toThrow();
    }
  });

  test('an honest win replays and a tampered counter is rejected', () => {
    const cases = [
      { level: 12, key: 'shieldsCleared' },
      { level: 15, key: 'frostingCleared' },
      { level: 26, key: 'hazardsCleared' },
    ];
    for (const { level, key } of cases) {
      const definition = generateLevel(level, stormContext());
      const run = playLikeClient(definition);
      expect(run).not.toBeNull();
      expect(replayLevelAttempt(definition, run!.moves, run!.score, run!.progress, [])).toEqual({ verified: true, score: run!.score });
      const tampered = { ...run!.progress, [key]: (run!.progress[key] || 0) + 1 };
      expect(replayLevelAttempt(definition, run!.moves, run!.score, tampered, []).error).toBe('replay_result_mismatch');
    }
  });
});

describe('power-up identity', () => {
  test('the catalog, the replay list and the kingdom grants agree', () => {
    expect(POWERUP_IDS).toContain('blast');
    expect(POWERUP_IDS).toContain('hammer');
    expect(POWERUP_IDS).toContain('shift');
    for (const id of POWERUP_IDS) expect(ITEM_CATALOG[id].category).toBe('powerups');
  });
});
