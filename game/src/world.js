// Gobble Run's world: the run itself, with no DOM in it at all — the
// renderer paints this state and the menus read it, and a Node script can
// import this file and play a whole run to prove the rules work.
//
// The turkey, Pip, runs from the barnyard to the farmhouse kitchen through
// six zones. The farmer chases from behind: every hit and stumble lets him
// gain ground, clean running and corn push him back, and ducking down in the
// cornfield hides Pip entirely. Lose all hearts, or let the farmer reach
// Pip, and the run ends caught; reach the end of the kitchen and Pip is free.
import { GROUND_Y, PALETTE, PLAYER, PX_PER_M, RUN, STEP, VIEW, ZONE_LENGTH_M, ZONES, upgradeCost, UPGRADES } from './config.js';

export const EVENT_HIT = 'hit';
export const EVENT_OVER = 'over';
export const EVENT_ZONE = 'zone';
export const EVENT_PICKUP = 'pickup';
export const EVENT_POWER = 'power';
export const EVENT_BARK = 'bark';
export const EVENT_DODGE = 'dodge';

const HAZARD_JUMP = new Set(['fence', 'haybale', 'pumpkin', 'stalk', 'scarecrow', 'cone', 'pot', 'car', 'truck', 'gap']);

function blankStats() {
  return {
    jumps: 0,
    cornRun: 0,
    feathers: 0,
    cleanZones: 0,
    dogJumps: 0,
    knivesDodged: 0,
    hideSeconds: 0,
    wingsUsed: 0,
    endlessBestM: 0,
    escapes: 0,
    comebacks: 0,
    score: 0,
  };
}

export function createWorld(random) {
  const state = {
    mode: 'campaign',
    distanceM: 0,
    zoneIndex: 0,
    zoneM: 0,
    time: 0,
    score: 0,
    corn: 0,
    lives: RUN.lives,
    maxLives: RUN.lives,
    farmer: RUN.farmerStart,
    speed: 0,
    stumble: 0,
    invulnerable: 0,
    wings: 0,
    shield: false,
    magnetLevel: 0,
    upgrades: { boots: 0, cushion: 0, magnet: 0, wax: 0, repellent: 0 },
    player: { x: PLAYER.startX, y: GROUND_Y - PLAYER.height, vy: 0, onGround: true, ducking: false, squash: 0, runPhase: 0 },
    entities: [],
    particles: [],
    floats: [],
    stats: blankStats(),
    zoneHits: 0,
    nextSpawnM: 12,
    dog: null,
    dogCooldown: 0,
    over: null,
    zoneCleared: false,
    attract: true,
    dustTimer: 0,
    leafTimer: 0,
    seed: 0,
  };

  function zone() {
    return ZONES[state.zoneIndex % ZONES.length];
  }

  function runSpeed() {
    let speed = zone().baseSpeed;
    if (state.mode === 'endless') speed *= 1 + Math.min(0.6, state.distanceM / 2400);
    if (state.wings > 0) speed *= 1.45;
    if (state.stumble > 0) speed *= 0.55;
    return speed;
  }

  function spawnDust() {
    state.particles.push({
      kind: 'dust', x: state.player.x + 6, y: GROUND_Y - 4,
      vx: -60 - random.next() * 40, vy: -30 - random.next() * 40,
      life: 0.5, maxLife: 0.5, size: 5 + random.next() * 5,
    });
  }

  function burstFeathers(x, y) {
    for (let i = 0; i < 14; i += 1) {
      state.particles.push({
        kind: 'feather', x, y,
        vx: (random.next() - 0.5) * 360, vy: -80 - random.next() * 220,
        life: 0.9, maxLife: 0.9, size: 5 + random.next() * 6,
        rot: random.next() * Math.PI * 2, vrot: (random.next() - 0.5) * 8,
      });
    }
  }

  function sparkle(x, y, color) {
    for (let i = 0; i < 6; i += 1) {
      state.particles.push({
        kind: 'spark', x, y,
        vx: (random.next() - 0.5) * 160, vy: -40 - random.next() * 120,
        life: 0.4, maxLife: 0.4, size: 3 + random.next() * 3, color,
      });
    }
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color: color || '#fff6e0', life: 0.9, maxLife: 0.9 });
  }

  function spawnCornArc(x) {
    const count = 3 + random.int(0, 2);
    for (let i = 0; i < count; i += 1) {
      const cx = x + i * 46;
      const cy = GROUND_Y - 70 - Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 90;
      state.entities.push({ kind: 'corn', x: cx, y: cy, w: 34, h: 40, bob: random.next() * Math.PI * 2 });
    }
  }

  function spawnPower(x) {
    const kind = random.pick(['wing', 'shield', 'heart']);
    state.entities.push({ kind, x, y: GROUND_Y - 150, w: 44, h: 44, bob: random.next() * Math.PI * 2 });
  }

  function spawnHazard(x, kind) {
    const base = { kind, x, w: 40, h: 60 };
    switch (kind) {
      case 'fence': Object.assign(base, { w: 26, h: 74, y: GROUND_Y - 74 }); break;
      case 'haybale': Object.assign(base, { w: 76, h: 66, y: GROUND_Y - 66 }); break;
      case 'pumpkin': Object.assign(base, { w: 54, h: 54, y: GROUND_Y - 54, vx: -60, rot: 0 }); break;
      case 'stalk': Object.assign(base, { w: 44, h: 112, y: GROUND_Y - 112 }); break;
      case 'scarecrow': Object.assign(base, { w: 58, h: 132, y: GROUND_Y - 132 }); break;
      case 'gap': Object.assign(base, { w: 90 + random.int(0, 40), h: 10, y: GROUND_Y }); break;
      case 'log': Object.assign(base, { w: 130, h: 26, y: GROUND_Y - 26, platform: true }); break;
      case 'stone': Object.assign(base, { w: 56, h: 22, y: GROUND_Y - 22, platform: true }); break;
      case 'branch': Object.assign(base, { w: 150, h: 50, y: GROUND_Y - 100 }); break;
      case 'pinecone': Object.assign(base, { w: 30, h: 38, x, y: -40, vy: 240 + random.next() * 120, falling: true }); break;
      case 'car': Object.assign(base, { w: 150, h: 66, y: GROUND_Y - 66, vx: -100 }); break;
      case 'truck': Object.assign(base, { w: 220, h: 96, y: GROUND_Y - 96, vx: -80 }); break;
      case 'cone': Object.assign(base, { w: 40, h: 52, y: GROUND_Y - 52 }); break;
      case 'knife': Object.assign(base, { w: 52, h: 16, x, y: GROUND_Y - 320, vx: -620, vy: -260, thrown: true, counted: false }); break;
      case 'oven': Object.assign(base, { w: 210, h: 58, y: GROUND_Y - 58, timer: random.next() * 2.4, hot: true }); break;
      case 'pot': Object.assign(base, { w: 72, h: 60, y: GROUND_Y - 60, vx: -40 }); break;
      default: Object.assign(base, { y: GROUND_Y - 60 });
    }
    state.entities.push(base);
  }

  function spawnPattern() {
    const z = zone();
    const x = VIEW.width + 120 + random.range(0, 200);
    // While Biscuit is on the prowl he IS the hazard: nothing else spawns.
    if (state.dog) {
      if (random.chance(0.5)) spawnCornArc(x);
      state.nextSpawnM = state.distanceM + 10;
      return;
    }
    const roll = random.next();
    if (roll < 0.55) {
      spawnHazard(x, random.pick(z.hazards));
    } else if (roll < 0.8) {
      spawnCornArc(x);
    } else if (roll < 0.88) {
      spawnPower(x);
      // A low branch never trails a power-up: Pip must be on the ground to
      // duck under it, not still landing from the jump a power-up invites.
      const extra = z.hazards.filter((h) => h !== 'branch');
      if (random.chance(0.5)) spawnHazard(x + 260, random.pick(extra));
    } else if (z.id === 'riverbank') {
      // A gap with a stone or a log to land on.
      const gapW = 90 + random.int(0, 40);
      state.entities.push({ kind: 'gap', x, y: GROUND_Y, w: gapW, h: 10 });
      const mid = random.chance(0.6) ? 'stone' : 'log';
      spawnHazard(x + gapW / 2 - (mid === 'stone' ? 28 : 65), mid);
    } else {
      // Two hazards in a row — but never a low branch second: Pip would
      // still be landing from the first jump when it arrives, with no
      // time to get down and duck under it.
      const first = random.pick(z.hazards);
      spawnHazard(x, first);
      const rest = z.hazards.filter((h) => h !== 'branch');
      spawnHazard(x + 420 + random.int(0, 140), random.pick(rest));
    }
    // Golden feathers are rare and always worth the chase.
    if (random.chance(0.06)) {
      state.entities.push({ kind: 'feather', x: x + 320, y: GROUND_Y - 220, w: 36, h: 40, bob: 0 });
    }
    // The dog drops by in the cornfield and the forest — never right under
    // a low branch, where ducking from one and jumping the other would
    // leave Pip no good move.
    const branchNear = state.entities.some((e) => e.kind === 'branch' && e.x > state.player.x - 100 && e.x < state.player.x + 600);
    if ((z.id === 'cornfield' || z.id === 'pineforest') && !state.dog && !branchNear && state.dogCooldown <= 0 && random.chance(0.4)) {
      state.dog = { x: Math.max(30, state.player.x - 190), y: GROUND_Y - 46, vx: 0, vy: 0, phase: 'chase', t: 0, jumped: false };
    }
    const gapM = random.range(22, 38) * (z.baseSpeed / 380);
    state.nextSpawnM = state.distanceM + gapM;
  }

  function playerRect() {
    const p = state.player;
    const h = p.ducking ? PLAYER.duckHeight : PLAYER.height;
    return { x: p.x, y: p.y + (PLAYER.height - h), w: PLAYER.width, h };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function hurt(events, reason) {
    if (state.invulnerable > 0) return;
    if (state.shield) {
      state.shield = false;
      state.invulnerable = RUN.invulnerableSeconds;
      addFloat(state.player.x + 20, state.player.y - 20, 'SHIELD!', '#9fd8ff');
      burstFeathers(state.player.x + 30, state.player.y + 30);
      events.push({ type: EVENT_HIT, blocked: true, reason });
      return;
    }
    state.lives -= 1;
    state.zoneHits += 1;
    state.farmer = Math.min(RUN.farmerCaughtAt, state.farmer + RUN.farmerHitGain * (state.upgrades.repellent > 0 ? 0.5 : 1));
    state.stumble = 0.5;
    state.invulnerable = RUN.invulnerableSeconds;
    burstFeathers(state.player.x + 30, state.player.y + 30);
    events.push({ type: EVENT_HIT, reason });
    if (state.lives <= 0) {
      endRun(events, 'caught');
    }
  }

  function endRun(events, reason) {
    if (state.over) return;
    const escaped = reason === 'escaped';
    if (escaped) {
      state.stats.escapes += 1;
      if (state.lives === 1) state.stats.comebacks += 1;
    }
    state.stats.score = Math.floor(state.score);
    state.stats.endlessBestM = Math.max(state.stats.endlessBestM, Math.floor(state.distanceM));
    state.over = { reason, score: Math.floor(state.score), distanceM: Math.floor(state.distanceM), corn: state.corn, zone: zone().name };
    events.push({ type: EVENT_OVER, reason });
  }

  function clearZone(events) {
    state.score += RUN.zoneClearBonus;
    addFloat(state.player.x + 40, state.player.y - 40, `+${RUN.zoneClearBonus} ZONE CLEAR!`, '#ffd94a');
    if (state.zoneHits === 0) state.stats.cleanZones += 1;
    state.zoneHits = 0;
    events.push({ type: EVENT_ZONE, zone: zone().name, index: state.zoneIndex });
    if (state.mode === 'campaign' && state.zoneIndex >= ZONES.length - 1) {
      endRun(events, 'escaped');
      return;
    }
    state.zoneIndex += 1;
    state.zoneM = 0;
    state.zoneCleared = true;
  }

  function reset(mode) {
    state.mode = mode || 'campaign';
    state.distanceM = 0;
    state.zoneIndex = 0;
    state.zoneM = 0;
    state.time = 0;
    state.score = 0;
    state.corn = 0;
    state.lives = RUN.lives;
    state.maxLives = RUN.lives;
    state.farmer = RUN.farmerStart;
    state.speed = 0;
    state.stumble = 0;
    state.invulnerable = 0;
    state.wings = 0;
    state.shield = false;
    state.magnetLevel = 0;
    state.upgrades = { boots: 0, cushion: 0, magnet: 0, wax: 0, repellent: 0 };
    state.player = { x: PLAYER.startX, y: GROUND_Y - PLAYER.height, vy: 0, onGround: true, ducking: false, squash: 0, runPhase: 0 };
    state.entities = [];
    state.particles = [];
    state.floats = [];
    state.stats = blankStats();
    state.zoneHits = 0;
    state.nextSpawnM = 12;
    state.dog = null;
    state.dogCooldown = 6;
    state.over = null;
    state.zoneCleared = false;
    state.attract = false;
    state.dustTimer = 0;
    state.leafTimer = 0;
  }

  function buyUpgrade(id) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up) return false;
    const level = state.upgrades[id];
    if (level >= up.maxLevel) return false;
    const cost = upgradeCost(up, level);
    if (state.corn < cost) return false;
    state.corn -= cost;
    state.upgrades[id] = level + 1;
    if (id === 'cushion') {
      state.maxLives = Math.min(RUN.maxLives, state.maxLives + 1);
      state.lives = Math.min(state.maxLives, state.lives + 1);
    }
    if (id === 'magnet') state.magnetLevel = state.upgrades.magnet;
    return true;
  }

  let prevJump = false;

  function step(dt, input) {
    const events = [];
    if (state.over) return events;
    state.time += dt;
    const p = state.player;
    const z = zone();

    // --- the player ---
    const speed = runSpeed();
    state.speed = speed;
    const move = input.move || 0;
    // Sturdy Boots make Pip himself quicker on his feet — better
    // steering, not a faster world: the scroll speed, and with it the
    // time to react, stays the same.
    const moveSpeed = PLAYER.moveSpeed * (1 + 0.12 * state.upgrades.boots);
    p.x = Math.min(PLAYER.maxX, Math.max(PLAYER.minX, p.x + move * moveSpeed * dt));
    p.ducking = !!input.duck && p.onGround;
    const wantJump = !!input.jump && !prevJump;
    prevJump = !!input.jump;
    if (wantJump && p.onGround) {
      p.vy = -PLAYER.jumpVelocity;
      p.onGround = false;
      p.squash = -0.25;
      state.stats.jumps += 1;
      events.push({ type: 'jump' });
    }
    if (!p.onGround) {
      p.vy += PLAYER.gravity * dt;
      p.y += p.vy * dt;
    }
    p.squash *= Math.pow(0.001, dt);
    p.runPhase += dt * (speed / 28);

    // Landing: the ground, or a log or stone over a river gap.
    if (!p.onGround) {
      let landed = null;
      if (p.vy >= 0) {
        for (const e of state.entities) {
          if (!e.platform) continue;
          const feet = p.y + PLAYER.height;
          if (feet >= e.y - 6 && feet <= e.y + 26 && p.x + PLAYER.width > e.x + 6 && p.x < e.x + e.w - 6) {
            landed = e.y - PLAYER.height;
            break;
          }
        }
      }
      if (landed !== null) {
        p.y = landed;
        p.vy = 0;
        p.onGround = true;
        p.squash = 0.3;
        events.push({ type: 'land' });
      } else if (p.y >= GROUND_Y - PLAYER.height) {
        // Over a river gap the ground is not there: check the gaps first.
        const cx = p.x + PLAYER.width / 2;
        let overGap = false;
        for (const e of state.entities) {
          if (e.kind === 'gap' && cx > e.x + 8 && cx < e.x + e.w - 8) overGap = true;
        }
        if (!overGap) {
          p.y = GROUND_Y - PLAYER.height;
          p.vy = 0;
          p.onGround = true;
          p.squash = 0.3;
          events.push({ type: 'land' });
        }
      }
    }
    // Fell into the river.
    if (p.y > GROUND_Y + 140) {
      p.y = GROUND_Y - PLAYER.height;
      p.vy = 0;
      p.onGround = true;
      hurt(events, 'river');
    }

    // On the ground, a river gap is a hole, not a floor: step into it and
    // Pip starts falling. A log or a stone underfoot is a step to walk on.
    if (p.onGround) {
      const cx = p.x + PLAYER.width / 2;
      const feet = p.y + PLAYER.height;
      let overGap = false;
      let platformTop = null;
      for (const e of state.entities) {
        if (e.kind === 'gap' && cx > e.x + 8 && cx < e.x + e.w - 8) overGap = true;
        if (e.platform && feet >= e.y - 6 && feet <= e.y + 26 && p.x + PLAYER.width > e.x + 6 && p.x < e.x + e.w - 6) {
          platformTop = e.y;
        }
      }
      if (platformTop !== null) {
        p.y = platformTop - PLAYER.height;
      } else if (overGap) {
        p.onGround = false;
        p.vy = 0;
      }
    }

    // --- the world scrolls ---
    const scroll = speed * dt;
    const distStep = scroll / PX_PER_M;
    state.distanceM += distStep;
    state.zoneM += distStep;
    state.score += distStep * (state.wings > 0 ? 2 : 1);
    state.stats.score = Math.floor(state.score);

    // --- the farmer ---
    const hiding = p.ducking && z.id === 'cornfield';
    if (hiding) {
      state.farmer = Math.max(0, state.farmer - RUN.farmerHideCalmPerSecond * dt);
      state.stats.hideSeconds += dt;
    } else {
      state.farmer = Math.max(0, state.farmer - RUN.farmerCalmPerSecond * dt);
    }
    if (state.farmer >= RUN.farmerCaughtAt) {
      endRun(events, 'caught');
      return events;
    }

    // --- timers ---
    if (state.stumble > 0) state.stumble -= dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.wings > 0) state.wings -= dt;
    if (state.dogCooldown > 0) state.dogCooldown -= dt;

    // --- spawning ---
    if (state.distanceM >= state.nextSpawnM && !state.zoneCleared) spawnPattern();

    // --- entities ---
    const rect = playerRect();
    for (let i = state.entities.length - 1; i >= 0; i -= 1) {
      const e = state.entities[i];
      const prevX = e.x;
      e.x -= scroll + (e.vx || 0) * dt;
      if (e.kind === 'pumpkin') e.rot = (e.rot || 0) + dt * 6;
      if (e.kind === 'pinecone' && e.falling) {
        e.vy += 900 * dt;
        e.y += e.vy * dt;
        if (e.y > GROUND_Y - e.h) {
          e.y = GROUND_Y - e.h;
          e.falling = false;
        }
      }
      if (e.kind === 'knife' && e.thrown) {
        e.vy += 1400 * dt;
        e.y += e.vy * dt;
        if (e.y > GROUND_Y - 6) {
          e.y = GROUND_Y - 6;
          e.thrown = false;
          e.vy = 0;
        }
      }
      if (e.kind === 'oven') {
        e.timer += dt;
        e.hot = (e.timer % 2.4) < 1.3;
      }
      if (e.bob !== undefined) e.bob += dt * 3;

      // Magnet: corn, seeds and feathers drift toward Pip.
      if (state.magnetLevel > 0 && (e.kind === 'corn' || e.kind === 'seed' || e.kind === 'feather')) {
        const dx = p.x + 30 - e.x;
        const dy = p.y + 30 - e.y;
        const d = Math.hypot(dx, dy);
        const pull = 120 * state.magnetLevel;
        if (d < 260 && d > 1) {
          e.x += (dx / d) * pull * dt;
          e.y += (dy / d) * pull * dt;
        }
      }

      // Knife dodged: it passed Pip without touching him.
      if (e.kind === 'knife' && !e.counted && prevX >= p.x + 10 && e.x < p.x + 10) {
        e.counted = true;
        state.stats.knivesDodged += 1;
        events.push({ type: EVENT_DODGE, kind: 'knife' });
      }

      // Off the left edge: gone.
      if (e.x + e.w < -80) {
        state.entities.splice(i, 1);
        continue;
      }

      // Pickups and power-ups.
      if (e.kind === 'corn' || e.kind === 'seed' || e.kind === 'feather' || e.kind === 'wing' || e.kind === 'shield' || e.kind === 'heart') {
        if (overlaps(rect, e)) {
          if (e.kind === 'corn') {
            state.corn += 1;
            state.stats.cornRun += 1;
            state.score += RUN.cornScore;
            state.farmer = Math.max(0, state.farmer - RUN.farmerCornCalm);
            sparkle(e.x + 17, e.y + 20, PALETTE.corn);
            addFloat(e.x, e.y - 10, '+10', PALETTE.corn);
          } else if (e.kind === 'seed') {
            state.score += RUN.seedScore;
            sparkle(e.x + 12, e.y + 12, PALETTE.seed);
            addFloat(e.x, e.y - 10, '+5', PALETTE.seed);
          } else if (e.kind === 'feather') {
            state.stats.feathers += 1;
            state.score += RUN.featherScore;
            sparkle(e.x + 18, e.y + 20, PALETTE.gold);
            addFloat(e.x, e.y - 10, '+50 GOLDEN FEATHER!', PALETTE.gold);
          } else if (e.kind === 'wing') {
            state.wings = 6 * (state.upgrades.wax > 0 ? 2 : 1);
            state.stats.wingsUsed += 1;
            addFloat(e.x, e.y - 10, 'SPEED WINGS!', '#9fd8ff');
            events.push({ type: EVENT_POWER, kind: 'wing' });
          } else if (e.kind === 'shield') {
            state.shield = true;
            addFloat(e.x, e.y - 10, 'SHIELD!', '#9fd8ff');
            events.push({ type: EVENT_POWER, kind: 'shield' });
          } else if (e.kind === 'heart') {
            state.lives = Math.min(state.maxLives, state.lives + 1);
            addFloat(e.x, e.y - 10, '+1 HEART', PALETTE.heart);
            events.push({ type: EVENT_POWER, kind: 'heart' });
          }
          events.push({ type: EVENT_PICKUP, kind: e.kind });
          state.entities.splice(i, 1);
          continue;
        }
        continue;
      }

      // Hazards.
      if (e.kind === 'gap') continue; // the ground check above handles it
      if (e.kind === 'oven') {
        if (e.hot && p.onGround && overlaps(rect, e)) hurt(events, 'oven');
        continue;
      }
      if (e.kind === 'branch') {
        // A low branch only catches a turkey running upright into it — and
        // it gives a beat of grace, so landing under one from a jump is
        // not an instant hit: duck as soon as Pip is down and he slips by.
        if (!p.ducking && overlaps(rect, e)) {
          state.branchTime = (state.branchTime || 0) + dt;
          if (state.branchTime > 0.25) {
            state.branchTime = 0;
            hurt(events, 'branch');
          }
        } else {
          state.branchTime = 0;
        }
        continue;
      }
      if (HAZARD_JUMP.has(e.kind) || e.kind === 'pinecone') {
        if (overlaps(rect, e)) hurt(events, e.kind);
      }
    }

    // --- Biscuit the farm dog ---
    if (state.dog) {
      const dog = state.dog;
      dog.t += dt;
      if (dog.phase === 'chase') {
        const targetX = Math.max(10, p.x - 120);
        dog.x = Math.min(targetX, dog.x + (speed + 90) * dt);
        if (dog.t > 1.4) {
          dog.phase = 'telegraph';
          dog.t = 0;
          events.push({ type: EVENT_BARK });
        }
      } else if (dog.phase === 'telegraph') {
        const targetX = Math.max(10, p.x - 120);
        dog.x = Math.min(targetX, dog.x + speed * dt);
        // Biscuit only pounces once Pip is on the ground: pouncing at a
        // turkey already in the air would be a hit Pip could never dodge.
        if (dog.t > 0.55 && (p.onGround || dog.t > 2.0)) {
          dog.phase = 'lunge';
          dog.t = 0;
          dog.vy = -720;
          dog.vx = 420;
          dog.dist = 0;
        }
      } else if (dog.phase === 'lunge') {
        dog.x += dog.vx * dt;
        dog.y += dog.vy * dt;
        dog.vy += 2400 * dt;
        dog.dist = (dog.dist || 0) + dog.vx * dt;
        if (dog.y >= GROUND_Y - 46) {
          dog.y = GROUND_Y - 46;
          dog.phase = 'retreat';
          dog.t = 0;
        }
        // Leapt clean over him while he passed under Pip.
        if (!dog.jumped && dog.x > p.x + PLAYER.width && !p.onGround) {
          dog.jumped = true;
          state.stats.dogJumps += 1;
          events.push({ type: EVENT_DODGE, kind: 'dog' });
        }
        // The pounce only bites once Biscuit has covered some ground: the
        // step he leaves the ground he is still beside Pip, and a hit
        // there would be one Pip never had a chance to dodge.
        if (dog.dist > 90 && overlaps(rect, { x: dog.x, y: dog.y, w: 74, h: 46 })) hurt(events, 'dog');
      } else {
        dog.x -= (speed + 160) * dt;
        if (dog.t > 1.6) {
          state.dog = null;
          state.dogCooldown = 7 + random.next() * 6;
          // Breathing room after Biscuit leaves: no hazard right behind him.
          state.nextSpawnM = Math.max(state.nextSpawnM, state.distanceM + 14);
        }
      }
    }

    // --- particles and floats ---
    state.dustTimer -= dt;
    if (p.onGround && state.dustTimer <= 0) {
      spawnDust();
      state.dustTimer = 0.09;
    }
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      state.particles.push({
        kind: 'leaf', x: VIEW.width + 20, y: random.range(40, 320),
        vx: -40 - random.next() * 60, vy: 20 + random.next() * 30,
        life: 6, maxLife: 6, size: 7 + random.next() * 6,
        rot: random.next() * Math.PI * 2, vrot: (random.next() - 0.5) * 3,
      });
      state.leafTimer = 0.7 + random.next() * 1.2;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'feather') {
        pt.vy += 300 * dt;
        pt.rot += pt.vrot * dt;
      }
      if (pt.kind === 'leaf') pt.rot += pt.vrot * dt;
      if (pt.life <= 0 || pt.x < -40) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.life -= dt;
      f.y -= 40 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }

    // --- zone clear ---
    if (state.zoneM >= ZONE_LENGTH_M) {
      clearZone(events);
    }

    return events;
  }

  // The title screen's attract mode: the farm scrolls by behind the menu.
  function attractStep(dt) {
    state.time += dt;
    state.player.runPhase += dt * 8;
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      state.particles.push({
        kind: 'leaf', x: VIEW.width + 20, y: random.range(40, 320),
        vx: -40 - random.next() * 60, vy: 20 + random.next() * 30,
        life: 6, maxLife: 6, size: 7 + random.next() * 6,
        rot: random.next() * Math.PI * 2, vrot: (random.next() - 0.5) * 3,
      });
      state.leafTimer = 0.9;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += (pt.vrot || 0) * dt;
      if (pt.life <= 0 || pt.x < -40) state.particles.splice(i, 1);
    }
  }

  return {
    state,
    zone,
    reset,
    step,
    attractStep,
    buyUpgrade,
    // Called when the shop closes: the next zone starts a little way ahead.
    beginNextZone() {
      state.zoneCleared = false;
      state.nextSpawnM = state.distanceM + 8;
    },
    farmerX() {
      // The farmer runs behind Pip; the meter decides how close he is.
      return state.player.x - 270 + state.farmer * 2.3;
    },
  };
}
