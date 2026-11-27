// The screenshot scenes behind ?shot=start|play|shop|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame. The play scene's pilot looks
// well ahead and keeps its hearts; the end scene's looks only a moment
// ahead, so it is caught out once the pace picks up, as a hurried player is.
import { GROUND_Y, PLAYER, STEP, VIEW, ZONE_LENGTH_M } from './config.js';
import { EVENT_OVER, EVENT_ZONE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_TARGET_M = 430;
const PLAY_LIMIT_SECONDS = 90;
const END_LIMIT_SECONDS = 120;
const HORIZON_PLAY = 0.9;
const HORIZON_END = 0.3;
const SAMPLE = 1 / 30;

const JUMPABLE = new Set(['fence', 'haybale', 'pumpkin', 'stalk', 'scarecrow', 'cone', 'pot', 'car', 'truck', 'stone', 'log', 'gap', 'pinecone']);

/** Seconds until the turkey, running on the ground, meets a hazard it must jump. */
function timeToJumpHazard(state, horizon) {
  const p = state.player;
  const px = p.x + PLAYER.width / 2;
  const speed = Math.max(200, state.speed || 320);
  let soonest = Infinity;
  let soonestKind = null;
  for (const e of state.entities) {
    if (!JUMPABLE.has(e.kind)) continue;
    const gap = e.x - px;
    // Rolling pumpkins and speeding cars close in faster than the scroll.
    const approach = speed + Math.max(0, -(e.vx || 0));
    if (gap < -40 || gap > approach * horizon + 80) continue;
    const t = gap / approach;
    if (t < soonest) {
      soonest = t;
      soonestKind = e.kind;
    }
  }
  return { t: soonest, kind: soonestKind };
}

function branchAhead(state, horizon) {
  const p = state.player;
  const px = p.x + PLAYER.width / 2;
  const speed = Math.max(200, state.speed || 320);
  for (const e of state.entities) {
    if (e.kind !== 'branch') continue;
    // Duck while the branch is over Pip or about to be: from just behind
    // his beak to the horizon ahead. A branch already on him still counts
    // — standing up into it is the hit.
    if (e.x + e.w > p.x - 10 && e.x - (p.x + PLAYER.width) < speed * horizon + 60) return true;
  }
  return false;
}

function knifeNear(state) {
  const p = state.player;
  for (const e of state.entities) {
    if (e.kind === 'knife' && e.x > p.x - 40 && e.x < p.x + 260) return true;
  }
  return false;
}

/** The autopilot: jump the hazards, duck the branches, chase the corn. */
export function autopilot(state, horizon) {
  const p = state.player;
  const input = { move: 0, jump: false, duck: false };
  // Air control: steer right while airborne to stretch a jump over a
  // second hazard waiting just past the first — but only while there is
  // still runway ahead; pinned against the right edge, a jump goes nowhere.
  if (!p.onGround) {
    const px = p.x + PLAYER.width / 2;
    const speed = Math.max(200, state.speed || 320);
    if (p.x < 480) {
      for (const e of state.entities) {
        if (!JUMPABLE.has(e.kind)) continue;
        const gap = e.x - px;
        if (gap > -60 && gap < speed * 0.5 + 120) {
          input.move = 1;
          break;
        }
      }
    }
    return input;
  }
  if (branchAhead(state, horizon)) {
    input.duck = true;
    return input;
  }
  // A pinecone is falling onto Pip's head: step aside, do not jump up
  // into it. Move away from where it will land.
  for (const e of state.entities) {
    if (e.kind !== 'pinecone' || !e.falling) continue;
    const coneX = e.x + 15;
    const centre = p.x + PLAYER.width / 2;
    if (Math.abs(coneX - centre) < 80 && e.y < p.y + 40) {
      input.move = coneX > centre ? -1 : 1;
      return input;
    }
  }
  if (knifeNear(state)) {
    input.move = -1;
    return input;
  }
  const soonest = timeToJumpHazard(state, horizon);
  // A river gap needs an earlier jump: the turkey must land past its far edge.
  const jumpAt = soonest.kind === 'gap' ? 0.58 : 0.45;
  if (soonest.t < jumpAt) {
    input.jump = true;
    return input;
  }
  // No danger: drift back toward the left so there is always runway
  // ahead, then chase the nearest corn — but never walk left into a
  // hazard that just rolled past.
  if (p.x > 420) {
    let hazardLeft = false;
    for (const e of state.entities) {
      if (!JUMPABLE.has(e.kind) && e.kind !== 'pinecone' && e.kind !== 'knife') continue;
      if (e.x + e.w > p.x - 170 && e.x < p.x) hazardLeft = true;
    }
    if (!hazardLeft) {
      input.move = -1;
      return input;
    }
  }
  let corn = null;
  for (const e of state.entities) {
    if (e.kind === 'corn' && e.x > p.x - 20 && (corn === null || e.x < corn.x)) corn = e;
  }
  if (corn) {
    const cx = corn.x + 17;
    const centre = p.x + PLAYER.width / 2;
    if (cx > centre + 10) input.move = 1;
    else if (cx < centre - 10) input.move = -1;
  }
  // Biscuit is lunging: get off the ground.
  if (state.dog && state.dog.phase === 'lunge' && state.dog.x < p.x + 120 && state.dog.x > p.x - 160) {
    input.jump = true;
  }
  return input;
}

function playForward(world, seconds, horizon, stopWhen) {
  const state = world.state;
  let steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(state, horizon));
    // A cleared zone stops spawning until the shop closes: the staging
    // autopilot walks straight through the shop and into the next zone,
    // or the run past 400 m would be an empty field with nothing to jump.
    for (const e of events) {
      if (e.type === EVENT_ZONE && !state.over) world.beginNextZone();
    }
    if (stopWhen && stopWhen(events, state)) break;
    if (state.over) break;
  }
}

/**
 * Set `world` to the named scene (start, play, shop or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset('campaign');
  if (name !== 'play' && name !== 'shop' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.attractStep(STEP);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'shop') {
    playForward(world, 90, HORIZON_PLAY, (events) => events.some((e) => e.type === EVENT_ZONE));
    if (world.state.corn < 30) world.state.corn = 42;
    return { screen: SCREEN_SHOP };
  }
  if (name === 'end') {
    playForward(world, END_LIMIT_SECONDS, HORIZON_END, (events) => events.some((e) => e.type === EVENT_OVER));
    if (!world.state.over) {
      // A stubborn run: the farmer closes in and finishes it.
      world.state.lives = 1;
      world.state.farmer = 105;
      world.step(STEP, { move: 0, jump: false, duck: false });
    }
    return { screen: SCREEN_OVER };
  }
  // Play: run into the cornfield and hold the shot for a moment when
  // Pip is mid-jump over a hazard, so the frame shows the action, not
  // an empty stretch of field.
  playForward(world, PLAY_LIMIT_SECONDS, HORIZON_PLAY, (events, state) => {
    if (state.over) return true;
    if (state.distanceM < PLAY_TARGET_M) return false;
    if (state.player.onGround) return false;
    const px = state.player.x + PLAYER.width / 2;
    return state.entities.some((e) => {
      const gap = e.x - px;
      return gap > 0 && gap < 480 && (JUMPABLE.has(e.kind) || e.kind === 'knife' || e.kind === 'branch');
    });
  });
  return { screen: SCREEN_PLAY };
}
