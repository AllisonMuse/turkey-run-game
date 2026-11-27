// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, play, the shop between zones, paused, and the end screen.
//
// ?seed=N fixes the run's randomness. ?shot=start|play|shop|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, ZONES } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createWorld, EVENT_BARK, EVENT_DODGE, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_POWER, EVENT_ZONE } from './world.js';
import { createAchievements } from './achievements.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const achievements = createAchievements();

function readBest() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) || '{"score":0,"distance":0}');
  } catch {
    return { score: 0, distance: 0 };
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const best = readBest();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, {
      best,
      achCount: achievements.count(),
      hover: { x: -1, y: -1 },
      banner: null,
      toasts: [],
      muted: false,
      showHowTo: false,
      newBest: false,
      featsEarned: [],
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let showHowTo = false;
  let accumulator = 0;
  let last = performance.now();
  let pendingShop = 0;
  let banner = null;
  let toasts = [];
  let featsEarned = [];
  let newBest = false;
  let buttons = [];
  let mode = 'campaign';
  window.__turkeyGame.screen = () => screen;

  function announce(message) {
    status.textContent = message;
  }

  function setBanner(title, sub, seconds) {
    banner = { title, sub, life: seconds || 2.2 };
  }

  function startRun(nextMode) {
    mode = nextMode;
    world.reset(mode);
    featsEarned = [];
    newBest = false;
    screen = SCREEN_PLAY;
    setBanner(ZONES[0].name, ZONES[0].tagline, 2.4);
    announce(`Playing. ${world.state.lives} lives. Escape the farm!`);
  }

  function openShop() {
    screen = SCREEN_SHOP;
    audio.zoneClear();
    announce('Zone cleared. Spend your corn in the shop, then press Enter to continue.');
  }

  function closeShop() {
    world.beginNextZone();
    const z = world.zone();
    setBanner(z.name, z.tagline, 2.4);
    screen = SCREEN_PLAY;
    announce(`Entering ${z.name}.`);
  }

  function endRun() {
    screen = SCREEN_OVER;
    const over = world.state.over;
    if (over.score > best.score) {
      best = { score: over.score, distance: Math.max(best.distance, over.distanceM) };
      newBest = true;
      saveBest(best);
    } else if (over.distanceM > best.distance) {
      best = { score: best.score, distance: over.distanceM };
      saveBest(best);
    }
    if (over.reason === 'escaped') audio.escaped();
    else audio.caught();
    announce(over.reason === 'escaped' ? `Freedom! Score ${over.score}.` : `Caught. Score ${over.score}. Best ${best.score}.`);
  }

  function handleEvents(events) {
    for (const e of events) {
      if (e.type === EVENT_HIT) {
        audio.hit();
        if (!e.blocked) setBanner('OUCH!', 'The farmer gains ground…', 1.0);
      } else if (e.type === EVENT_PICKUP) {
        if (e.kind === 'corn' || e.kind === 'seed') audio.pickup();
        else if (e.kind === 'feather') audio.feather();
      } else if (e.type === EVENT_POWER) {
        audio.power();
      } else if (e.type === EVENT_BARK) {
        audio.bark();
      } else if (e.type === EVENT_DODGE) {
        audio.dodge();
      } else if (e.type === EVENT_ZONE) {
        if (world.state.over) continue;
        if (mode === 'endless') {
          setBanner(`${e.zone} cleared!`, 'The road goes on — faster now.', 2.0);
          audio.zoneClear();
        } else {
          pendingShop = 1.4;
          setBanner('ZONE CLEAR!', `+250 points — ${e.zone} behind you!`, 1.4);
        }
      } else if (e.type === EVENT_OVER) {
        endRun();
      } else if (e.type === 'jump') {
        audio.jump();
      } else if (e.type === 'land') {
        audio.land();
      }
    }
    // Feats earned this step become toasts.
    const earned = achievements.check(world.state.stats);
    for (const feat of earned) {
      featsEarned.push(feat);
      toasts.push({ name: feat.name, desc: feat.desc, life: 4 });
      audio.achievement();
    }
  }

  function clickButton(point) {
    if (!point) return false;
    for (const b of buttons) {
      if (b.disabled) continue;
      if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
        return b.id;
      }
    }
    return false;
  }

  function stepPlay() {
    if (pendingShop > 0) {
      pendingShop -= STEP;
      if (pendingShop <= 0) openShop();
      return;
    }
    const events = world.step(STEP, {
      move: input.direction(),
      jump: input.jumping(),
      duck: input.ducking(),
    });
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += frameDt;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.toggleMute();
    }
    const click = input.takeClick();
    if (click) audio.unlock();

    if (screen === SCREEN_TITLE) {
      world.attractStep(STEP);
      const id = clickButton(click);
      if (id === 'campaign') startRun('campaign');
      else if (id === 'endless') startRun('endless');
      else if (id === 'howto') showHowTo = true;
      else if (id === 'close-howto') showHowTo = false;
      else if ((actions & ACTION_CONFIRM) && !showHowTo) startRun('campaign');
      else if ((actions & ACTION_CONFIRM) && showHowTo) showHowTo = false;
    } else if (screen === SCREEN_PLAY) {
      if ((actions & ACTION_PAUSE) && !world.state.over) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        while (accumulator >= STEP && screen === SCREEN_PLAY && !world.state.over) {
          stepPlay();
          accumulator -= STEP;
        }
      }
      if (banner) {
        banner.life -= frameDt;
        if (banner.life <= 0) banner = null;
      }
      toasts = toasts.filter((t) => {
        t.life -= frameDt;
        return t.life > 0;
      });
    } else if (screen === SCREEN_SHOP) {
      const digit = input.digit();
      if (digit >= 1 && digit <= 5) {
        const up = ['boots', 'cushion', 'magnet', 'wax', 'repellent'][digit - 1];
        if (world.buyUpgrade(up)) audio.power();
      }
      const id = clickButton(click);
      if (id && id.startsWith('buy:')) {
        if (world.buyUpgrade(id.slice(4))) audio.power();
      } else if (id === 'continue' || (actions & ACTION_CONFIRM)) {
        closeShop();
      }
    } else if (screen === SCREEN_PAUSED) {
      if ((actions & ACTION_PAUSE) || (actions & ACTION_CONFIRM) || click) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (screen === SCREEN_OVER) {
      const id = clickButton(click);
      if (id === 'again') startRun(mode);
      else if (id === 'endless') startRun('endless');
      else if (id === 'title') screen = SCREEN_TITLE;
      else if (actions & ACTION_CONFIRM) startRun(mode);
    }
    if (screen !== SCREEN_PLAY) accumulator = 0;

    buttons = renderer.draw(world.state, screen, {
      best,
      achCount: achievements.count(),
      hover: input.hover(),
      banner,
      toasts,
      muted: audio.muted,
      showHowTo,
      newBest,
      featsEarned,
    }).buttons || [];
  }

  // Leaving the tab pauses a running game rather than letting the farmer close in unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

// A handle for automated play-testing: the test script reads the state and
// drives the same keys a player would. The screen getter is wired up by
// runGame, where the screen variable lives.
window.__turkeyGame = { world, achievements, screen: () => 'title' };

if (shot) runShot(shot);
else runGame();
