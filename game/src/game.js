// Gobble Run 3D — the game itself: states, collisions, scoring, the shop,
// the dinner bell, the final chase, feats and the endless road.
// States: title -> intro -> play -> shop -> play ... -> escaped -> endless
// (or caught at any point). The farmer, the dog and the dinner bell are
// always working against Pip; corn, feathers and clean running push back.

const GobbleGame = (function () {
  const STATES = ['title', 'intro', 'play', 'shop', 'caught', 'escaped', 'paused'];

  function create(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
    const moonLight = new THREE.DirectionalLight(0xfff2c8, 1.1);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    moonLight.shadow.camera.left = -18;
    moonLight.shadow.camera.right = 18;
    moonLight.shadow.camera.top = 18;
    moonLight.shadow.camera.bottom = -18;
    moonLight.shadow.camera.far = 120;
    scene.add(moonLight);
    scene.add(moonLight.target);
    const ambient = new THREE.AmbientLight(0x8a7bb8, 0.85);
    scene.add(ambient);

    const state = {
      renderer: renderer,
      scene: scene,
      camera: camera,
      moonLight: moonLight,
      ambient: ambient,
      mode: 'title',
      paused: false,
      stageIndex: 0,
      stage: null,
      player: null,
      chaser: null,
      score: 0,
      corn: 0,
      feathers: 0,
      hearts: 3,
      shield: false,
      speedBoostUntil: 0,
      upgrades: { boots: 0, cushion: 0, magnet: 0, wax: 0, repellent: 0 },
      totalDistance: 0,
      stageDistance: 0,
      bellLeft: GobbleConfig.bellSeconds,
      bellRang: false,
      finalChase: false,
      knifeTimer: 0,
      lastHitAt: -99,
      nearMiss: 0,
      cornRun: 0,
      feats: {},
      endless: false,
      endlessStage: 0,
      speed: GobbleConfig.baseSpeed,
      now: 0,
      auto: false,
      seed: 1,
      overReason: '',
      muted: false,
    };

    state.player = GobblePlayer.create(scene);
    state.chaser = GobbleChaser.create(scene);
    loadFeats(state);
    applyStageLook(state, 0);
    state.stage = GobbleWorld.buildStage(scene, 0, state.seed);
    return state;
  }

  function loadFeats(state) {
    try {
      const saved = JSON.parse(localStorage.getItem('gobble-feats-v2') || '{}');
      state.feats = saved;
    } catch (error) {
      state.feats = {};
    }
  }

  function saveFeats(state) {
    try { localStorage.setItem('gobble-feats-v2', JSON.stringify(state.feats)); } catch (error) { /* private mode */ }
  }

  function unlockFeat(state, id) {
    if (state.feats[id]) return;
    state.feats[id] = true;
    saveFeats(state);
    const feat = GobbleConfig.feats.find(function (f) { return f.id === id; });
    if (feat) GobbleHud.toast('Feat unlocked: ' + feat.name + ' — ' + feat.desc);
  }

  function applyStageLook(state, stageIndex) {
    const cfg = GobbleConfig.stages[stageIndex % 3];
    state.scene.background = new THREE.Color(cfg.sky);
    state.scene.fog = new THREE.FogExp2(cfg.fog, 0.013);
    state.moonLight.color.setHex(cfg.moon);
    state.ambient.color.setHex(cfg.ambient);
  }

  function startStage(state, stageIndex) {
    if (state.stage) state.stage.dispose();
    state.stageIndex = stageIndex;
    applyStageLook(state, stageIndex);
    state.stage = GobbleWorld.buildStage(state.scene, stageIndex % 3, state.seed + stageIndex * 131);
    GobblePlayer.reset(state.player, state.upgrades);
    GobbleChaser.reset(state.chaser, state.upgrades);
    state.stageDistance = 0;
    state.bellLeft = GobbleConfig.bellSeconds;
    state.bellRang = false;
    state.finalChase = false;
    state.knifeTimer = 0;
    state.hearts = 3;
    state.shield = false;
    state.mode = 'intro';
    const cfg = GobbleConfig.stages[stageIndex % 3];
    GobbleHud.showIntro(cfg.name, cfg.sub);
  }

  function startGame(state) {
    const title = document.getElementById('title-screen');
    if (title) title.style.display = 'none';
    state.score = 0;
    state.corn = 0;
    state.feathers = 0;
    state.cornRun = 0;
    state.nearMiss = 0;
    state.endless = false;
    state.endlessStage = 0;
    state.upgrades = { boots: 0, cushion: 0, magnet: 0, wax: 0, repellent: 0 };
    state.speed = GobbleConfig.baseSpeed;
    GobbleAudio.startPad();
    startStage(state, 0);
  }

  function currentSpeed(state) {
    let speed = GobbleConfig.baseSpeed + state.stageIndex * 0.7;
    if (state.endless) speed *= 1 + Math.min(0.6, state.endlessStage * 0.08);
    if (state.player.sprinting) speed *= GobbleConfig.sprintMultiplier;
    if (state.now < state.speedBoostUntil) speed *= 1.3;
    return speed;
  }

  function stumble(state, why) {
    const now = state.now;
    if (now < state.player.invulnerableUntil) return;
    if (state.shield) {
      state.shield = false;
      state.player.invulnerableUntil = now + 1.2;
      GobbleHud.toast('Shield shattered — one hit blocked!');
      GobbleAudio.stumble();
      return;
    }
    state.chaser.gap = Math.max(0, state.chaser.gap - GobbleConfig.stumbleGain);
    GobbleAudio.stumble();
    const window = GobbleConfig.stumbleWindow + (state.upgrades.cushion || 0);
    if (now - state.lastHitAt < window) {
      state.hearts -= 1;
      state.lastHitAt = -99;
      GobbleHud.flashHit();
      if (state.hearts <= 0) {
        endRun(state, 'caught', why);
        return;
      }
    } else {
      state.lastHitAt = now;
    }
    state.player.invulnerableUntil = now + 1.2;
  }

  function endRun(state, mode, reason) {
    state.mode = mode;
    state.overReason = reason;
    GobbleAudio.stopPad();
    if (mode === 'caught') {
      GobbleAudio.caught();
      GobbleHud.showEnd(false, reason, state);
    } else {
      GobbleAudio.stageClear();
      unlockFeat(state, 'freedom');
      GobbleHud.showEnd(true, reason, state);
    }
  }

  function collectCorn(state, item) {
    item.taken = true;
    item.mesh.visible = false;
    state.corn += 1;
    state.cornRun += 1;
    state.score += GobbleConfig.cornScore;
    state.chaser.gap = Math.min(26, state.chaser.gap + GobbleConfig.cornPushback);
    GobbleAudio.pickup();
    if (state.cornRun >= 50) unlockFeat(state, 'corn-50');
  }

  function collectFeather(state, item) {
    item.taken = true;
    item.mesh.visible = false;
    state.feathers += 1;
    state.score += GobbleConfig.featherScore;
    GobbleAudio.feather();
    GobbleHud.toast('Golden feather ' + state.feathers + ' of 9!');
    unlockFeat(state, 'feather-1');
    if (state.feathers >= 9) unlockFeat(state, 'feather-9');
  }

  function collectPowerup(state, item) {
    item.taken = true;
    item.mesh.visible = false;
    if (item.kind === 'wings') {
      state.speedBoostUntil = state.now + 5;
      GobbleHud.toast('Speed Wings — 5 seconds of flight!');
    } else if (item.kind === 'shield') {
      state.shield = true;
      GobbleHud.toast('Shield up — the next hit bounces off!');
    } else {
      state.hearts = Math.min(3, state.hearts + 1);
      GobbleHud.toast('A warm heart — +1 heart!');
    }
    GobbleAudio.buy();
  }

  function buyUpgrade(state, index) {
    const item = GobbleConfig.shop[index];
    if (!item) return false;
    const level = state.upgrades[item.id];
    if (level >= 3) return false;
    const cost = item.cost[level];
    if (state.corn < cost) {
      GobbleHud.toast('Not enough corn — ' + item.name + ' costs ' + cost + '.');
      return false;
    }
    state.corn -= cost;
    state.upgrades[item.id] = level + 1;
    GobbleAudio.buy();
    GobbleHud.toast(item.name + ' level ' + (level + 1) + '!');
    GobbleHud.renderShop(state);
    return true;
  }

  function checkCollisions(state) {
    const player = state.player;
    const now = state.now;
    const stage = state.stage;

    // Hazards: jump the low ones, steer around the tall ones.
    stage.hazards.forEach(function (h) {
      if (h.hit || h.passed) return;
      const dz = h.z - player.z;
      if (dz > 1.2) return; // not reached yet (z decreases as we run)
      if (dz < -1.6) {
        h.passed = true;
        const lateral = Math.abs(GobbleConfig.laneX[h.lane] - player.x);
        if (lateral < 1.3 && lateral > 0.5) {
          state.nearMiss += 1;
          state.score += GobbleConfig.nearMissScore;
          if (state.nearMiss >= 5) unlockFeat(state, 'near-miss-5');
        }
        return;
      }
      if (Math.abs(dz) > 1.0) return;
      const lateral = Math.abs(GobbleConfig.laneX[h.lane] - player.x);
      if (lateral > h.def.w / 2 + 0.45) return;
      if (h.def.jumpable && player.y > h.def.h - 0.15) return; // cleared it in the air
      h.hit = true;
      stumble(state, 'a ' + h.type);
    });

    // The dog cuts across the lanes ahead.
    const dog = state.chaser.dog;
    if (Math.abs(dog.position.z - player.z) < 1.0 && Math.abs(dog.position.x - player.x) < 0.9 && player.y < 0.5) {
      if (!player.hidden) stumble(state, 'Biscuit the dog');
    }

    // Corn, feathers and power-ups.
    const magnetReach = 0.9 + (state.upgrades.magnet || 0) * 0.9;
    stage.corn.forEach(function (c) {
      if (c.taken) return;
      if (Math.abs(c.z - player.z) < 1.1 && Math.abs(GobbleConfig.laneX[c.lane] - player.x) < magnetReach) collectCorn(state, c);
    });
    stage.feathers.forEach(function (f) {
      if (f.taken) return;
      if (Math.abs(f.z - player.z) < 1.2 && Math.abs(GobbleConfig.laneX[f.lane] - player.x) < 1.1) collectFeather(state, f);
    });
    stage.powerups.forEach(function (p) {
      if (p.taken) return;
      if (Math.abs(p.z - player.z) < 1.2 && Math.abs(GobbleConfig.laneX[p.lane] - player.x) < 1.1) collectPowerup(state, p);
    });

    // Bushes: duck inside one and the farmer loses you.
    player.hidden = false;
    stage.bushes.forEach(function (b) {
      if (Math.abs(b.z - player.z) < 2.2 && Math.abs(GobbleConfig.laneX[b.lane] - player.x) < 1.2 && player.ducking) {
        player.hidden = true;
        unlockFeat(state, 'hide-1');
      }
    });

    // Falling knives in the final chase.
    stage.rain.forEach(function (k) {
      if (k.done) return;
      k.vy += 26 * 0.016;
      k.mesh.position.y -= k.vy * 0.016;
      if (k.mesh.position.y <= 0.4) {
        k.done = true;
        k.mesh.visible = false;
        if (Math.abs(k.z - player.z) < 1.0 && Math.abs(GobbleConfig.laneX[k.lane] - player.x) < 0.8 && player.y < 1.4) {
          stumble(state, 'a falling knife');
        }
      }
    });
  }

  function updatePlay(state, dt) {
    const player = state.player;
    state.speed = currentSpeed(state);
    const events = GobblePlayer.update(player, GobbleInput, dt, state.now, state.upgrades, state.speed);
    if (events.jumped) GobbleAudio.jump();
    if (events.flapped) { GobbleAudio.jump(); unlockFeat(state, 'first-flight'); }
    if (player.sprintTime > 5) unlockFeat(state, 'sprint-1');
    // The GOBBLE button: one loud gobble startles the farmer back a step.
    // It needs a few seconds to catch its breath between gobbles.
    if (GobbleInput.takeGobbleClick() && state.now >= (state.gobbleReadyAt || 0)) {
      state.gobbleReadyAt = state.now + 4;
      GobbleAudio.gobble();
      state.chaser.gap = Math.min(26, state.chaser.gap + 3);
      GobbleHud.toast('GOBBLE! The farmer flinches back!');
    }

    const moved = state.speed * dt;
    state.totalDistance += moved;
    state.stageDistance += moved;
    state.score += GobbleConfig.scorePerMetre * moved;

    // The dinner bell.
    if (!state.bellRang) {
      state.bellLeft -= dt;
      if (state.bellLeft <= 0) {
        state.bellRang = true;
        GobbleAudio.bell();
        GobbleHud.toast('The dinner bell rings — the farmer hunts harder!');
      }
    }

    // The final chase: the last 100 metres of the kitchen yard.
    if (state.stageIndex === 2 && !state.endless && state.stageDistance > 300 && !state.finalChase) {
      state.finalChase = true;
      GobbleHud.toast('THE FINAL CHASE — the gate is ahead, the farmer is sprinting!');
      GobbleAudio.bell();
    }
    if (state.finalChase) {
      state.knifeTimer -= dt;
      if (state.knifeTimer <= 0) {
        state.knifeTimer = 1.1;
        GobbleWorld.spawnKnifeRain(state.stage, player.z - 14, Math.floor(Math.random() * 3));
      }
    }

    const caught = GobbleChaser.update(state.chaser, player, dt, state.now, state);
    if (caught === 'caught') {
      endRun(state, 'caught', 'Farmer Bramwell caught up with his net');
      return;
    }

    checkCollisions(state);
    if (state.mode !== 'play') return;

    // Gate reached?
    if (state.stageDistance >= GobbleConfig.stageLength) {
      if (!state.bellRang) state.score += GobbleConfig.bellBonus;
      if (state.stageIndex === 0) unlockFeat(state, 'stage-1');
      if (state.stageIndex === 1) unlockFeat(state, 'stage-2');
      if (state.stageIndex === 2 && !state.endless) {
        unlockFeat(state, 'stage-3');
        if (state.nearMiss === 0 && state.hearts === 3) unlockFeat(state, 'no-hit');
        endRun(state, 'escaped', 'Pip slipped through the gate into the moonlit hills');
        return;
      }
      if (state.endless) {
        state.endlessStage += 1;
        GobbleHud.toast('Endless — ' + Math.round(state.totalDistance) + 'm and the road goes on!');
        startStage(state, state.stageIndex + 1);
        return;
      }
      state.mode = 'shop';
      GobbleAudio.stageClear();
      GobbleHud.showShop(state);
    }
  }

  function updateTitle(state, dt) {
    // Slow orbit around the farmyard while the title waits.
    const t = state.now;
    state.camera.position.set(Math.sin(t * 0.12) * 9, 4.5, 6 + Math.cos(t * 0.12) * 4);
    state.camera.lookAt(0, 1.5, -12);
    state.player.model.position.set(-5.4, 0, -2);
    state.player.model.rotation.y = 0.7 + Math.sin(t * 0.5) * 0.3;
    const wings = state.player.model.userData.wings;
    wings[0].rotation.z = 0.5 + Math.sin(t * 2) * 0.15;
    wings[1].rotation.z = -0.5 - Math.sin(t * 2) * 0.15;
    state.chaser.farmer.position.set(-4, 0, 4);
    state.chaser.dog.position.set(3.5, 0, 2);
    state.chaser.dog.rotation.y = -0.6;
  }

  function followCamera(state) {
    const player = state.player;
    const target = new THREE.Vector3(player.x * 0.55, 5.2 + player.y * 0.35, player.z + 8.5);
    state.camera.position.lerp(target, 0.12);
    state.camera.lookAt(player.x * 0.7, 0.8, player.z - 14);
    state.moonLight.position.set(player.x + 8, 26, player.z - 14);
    state.moonLight.target.position.set(player.x, 0, player.z - 12);
    // The night sky follows Pip so the moon and stars never run out.
    if (state.stage && state.stage.moon) {
      state.stage.moon.position.set(player.x - 26, 14, player.z - 120);
    }
    if (state.stage && state.stage.stars) {
      state.stage.stars.position.set(0, 0, player.z - 60);
    }
  }

  function update(state, dt, input) {
    state.now += dt;
    if (input.mutePressed()) {
      state.muted = GobbleAudio.toggleMute();
      GobbleHud.toast(state.muted ? 'Sound off' : 'Sound on');
    }
    if (state.mode === 'title') {
      updateTitle(state, dt);
      if (input.confirmPressed() || input.jumpPressed()) startGame(state);
      return;
    }
    if (state.mode === 'intro') {
      followCamera(state);
      if (input.confirmPressed() || input.jumpPressed()) {
        state.mode = 'play';
        GobbleHud.hideIntro();
      }
      return;
    }
    if (state.mode === 'shop') {
      const key = input.shopKey();
      if (key > 0) buyUpgrade(state, key - 1);
      if (input.confirmPressed() || input.jumpPressed()) {
        GobbleHud.hideShop();
        startStage(state, state.stageIndex + 1);
      }
      return;
    }
    if (state.mode === 'caught' || state.mode === 'escaped') {
      followCamera(state);
      if (input.confirmPressed() || input.jumpPressed()) {
        GobbleHud.hideEnd();
        if (state.mode === 'escaped' && state.endless === false) {
          // Keep running: the road never ends.
          state.endless = true;
          state.endlessStage = 1;
          startStage(state, 3);
        } else {
          startGame(state);
        }
      }
      return;
    }
    if (state.mode === 'paused') {
      if (input.pausePressed() || input.confirmPressed()) resumeFromPause(state);
      return;
    }
    if (state.mode !== 'play') return;
    if (input.pausePressed()) {
      state.mode = 'paused';
      GobbleHud.showPause(true);
      return;
    }
    updatePlay(state, dt);
    if (state.mode === 'play') followCamera(state);
    GobbleHud.render(state);
  }

  function resumeFromPause(state) {
    state.mode = 'play';
    GobbleHud.showPause(false);
  }

  return {
    create: create,
    update: update,
    startGame: startGame,
    startStage: startStage,
    buyUpgrade: buyUpgrade,
    resumeFromPause: resumeFromPause,
    STATES: STATES,
  };
})();

window.GobbleGame = GobbleGame;
