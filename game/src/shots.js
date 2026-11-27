// Gobble Run 3D — screenshot staging and the autopilot play-test.
// ?shot=title|play|hide|kitchen|end stages one frozen, framed moment for
// the screenshots. ?auto=1 plays the game with synthetic key presses and
// writes the result as JSON into #testout and document.title, so a
// headless browser can prove the campaign is completable.

const GobbleShots = (function () {
  function params() { return new URLSearchParams(window.location.search); }

  function stage(state, shot) {
    state.frozen = true;
    if (shot === 'title') return; // the title screen is the default state
    GobbleGame.startGame(state);
    if (shot === 'play') {
      GobbleGame.startStage(state, 1);
      state.mode = 'play';
      GobbleHud.hideIntro();
      state.player.z = -140;
      state.stageDistance = 140;
      state.totalDistance = 540;
      state.chaser.gap = 5;
      state.player.y = 1.1;
      state.player.vy = 0;
      state.player.grounded = false;
      state.score = 1240;
      state.corn = 23;
      state.feathers = 2;
    } else if (shot === 'hide') {
      GobbleGame.startStage(state, 1);
      state.mode = 'play';
      GobbleHud.hideIntro();
      const bush = state.stage.bushes[0];
      state.player.z = bush.z;
      state.player.lane = bush.lane;
      state.player.x = GobbleConfig.laneX[bush.lane];
      state.player.ducking = true;
      state.player.hidden = true;
      state.stageDistance = -bush.z;
      state.totalDistance = 400 - bush.z;
      state.chaser.gap = 9;
      state.chaser.dog.position.set(GobbleConfig.laneX[(bush.lane + 1) % 3], 0, bush.z - 8);
      state.chaser.dogZ = bush.z - 8;
      state.score = 860;
      state.corn = 14;
    } else if (shot === 'kitchen') {
      GobbleGame.startStage(state, 2);
      state.mode = 'play';
      GobbleHud.hideIntro();
      state.player.z = -330;
      state.stageDistance = 330;
      state.totalDistance = 1130;
      state.finalChase = true;
      state.chaser.gap = 4;
      state.bellRang = true;
      state.score = 3120;
      state.corn = 41;
      state.feathers = 5;
    } else if (shot === 'end') {
      state.score = 4860;
      state.corn = 57;
      state.feathers = 8;
      state.nearMiss = 7;
      state.totalDistance = 1240;
      GobbleHud.hideIntro();
      GobbleHud.showEnd(true, 'Pip slipped through the gate into the moonlit hills', state);
      state.mode = 'escaped';
    }
  }

  // --- Autopilot: plays through the real input path. ----------------------
  const held = {};
  function press(code) {
    if (held[code]) return;
    held[code] = true;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: code }));
  }
  function release(code) {
    if (!held[code]) return;
    held[code] = false;
    window.dispatchEvent(new KeyboardEvent('keyup', { code: code }));
  }
  function releaseAll() {
    ['ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft'].forEach(release);
  }

  function autopilot(state, dt) {
    const player = state.player;
    if (state.mode === 'title' || state.mode === 'intro') { press('Enter'); setTimeout(function () { release('Enter'); }, 50); return; }
    if (state.mode === 'shop') {
      // Spend the corn first: repellent keeps the farmer further back,
      // then boots for quicker steering. Then run on.
      if (state.corn >= 45 && state.upgrades.repellent === 0) { press('Digit5'); setTimeout(function () { release('Digit5'); }, 80); return; }
      if (state.corn >= 30 && state.upgrades.boots === 0) { press('Digit1'); setTimeout(function () { release('Digit1'); }, 80); return; }
      press('Enter'); setTimeout(function () { release('Enter'); }, 50); return;
    }
    if (state.mode === 'caught' || state.mode === 'escaped') return;
    if (state.mode !== 'play') return;

    const ahead = 16;
    const hazards = state.stage.hazards.filter(function (h) {
      return !h.hit && !h.passed && h.z < player.z + 1 && h.z > player.z - ahead;
    });
    // Biscuit counts as a hazard too when he is ahead in Pip's lane.
    const dog = state.chaser.dog;
    const dogLane = dog.position.x < -1.2 ? 0 : dog.position.x > 1.2 ? 2 : 1;
    const dogDist = player.z - dog.position.z;
    const dogThreat = dogDist > 0 && dogDist < 14 && dogLane === player.lane;
    const inLane = hazards.filter(function (h) { return h.lane === player.lane; });
    const nearest = inLane.length ? inLane[0] : null;

    if (dogThreat) {
      // Steer to a lane with no hazard and no dog in the next 14 metres.
      let freeLane = -1;
      for (let l = 0; l < 3; l++) {
        if (l === player.lane) continue;
        const blocked = hazards.some(function (h) { return h.lane === l && player.z - h.z < 14; });
        if (!blocked && dogLane !== l) { freeLane = l; break; }
      }
      if (freeLane >= 0 && dogDist < 11) {
        if (freeLane < player.lane) press('ArrowLeft'); else press('ArrowRight');
        setTimeout(function () { release('ArrowLeft'); release('ArrowRight'); }, 90);
      }
    } else if (nearest) {
      const dist = player.z - nearest.z;
      if (nearest.def.jumpable) {
        if (dist < 7 && player.grounded) { press('Space'); setTimeout(function () { release('Space'); }, 80); }
        else if (dist < 4 && !player.grounded && player.flapsLeft > 0) { press('Space'); setTimeout(function () { release('Space'); }, 80); }
      } else {
        // Find a lane with no hazard in the next 14 metres.
        let freeLane = -1;
        for (let l = 0; l < 3; l++) {
          if (l === player.lane) continue;
          const blocked = hazards.some(function (h) { return h.lane === l && player.z - h.z < 14; });
          if (!blocked) { freeLane = l; break; }
        }
        if (freeLane >= 0 && dist < 11) {
          if (freeLane < player.lane) press('ArrowLeft'); else press('ArrowRight');
          setTimeout(function () { release('ArrowLeft'); release('ArrowRight'); }, 90);
        }
      }
    } else {
      // No danger: drift toward the nearest corn line.
      const corn = state.stage.corn.filter(function (c) {
        return !c.taken && c.z < player.z && c.z > player.z - 22;
      });
      if (corn.length) {
        const lane = corn[0].lane;
        if (lane < player.lane) press('ArrowLeft');
        else if (lane > player.lane) press('ArrowRight');
        setTimeout(function () { release('ArrowLeft'); release('ArrowRight'); }, 90);
      }
    }

    // Sprint on open ground with stamina to spare.
    if (!nearest && player.stamina > 60) press('ShiftLeft'); else release('ShiftLeft');

    // Gobble when the farmer gets close: it buys three metres.
    if (state.chaser.gap < 8) {
      const btn = document.getElementById('gobble-btn');
      if (btn) btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    }
  }

  function finishAuto(state, reason) {
    releaseAll();
    const result = {
      ok: true,
      reason: reason,
      mode: state.mode,
      stage: state.stageIndex,
      score: Math.floor(state.score),
      distance: Math.floor(state.totalDistance),
      corn: state.corn,
      feathers: state.feathers,
      hearts: state.hearts,
      nearMiss: state.nearMiss,
      feats: Object.keys(state.feats).length,
      time: Math.round(state.now),
    };
    const out = document.getElementById('testout');
    if (out) out.textContent = 'AUTO-RESULT ' + JSON.stringify(result);
    document.title = 'AUTO-DONE';
    state.autoDone = true;
  }

  function apply(state) {
    const p = params();
    const shot = p.get('shot');
    const seed = parseInt(p.get('seed') || '1', 10);
    state.seed = seed;
    state.shotName = shot;
    if (p.get('auto') === '1') {
      state.auto = true;
      return { auto: true, shot: null };
    }
    if (shot) {
      stage(state, shot);
      return { auto: false, shot: shot };
    }
    return { auto: false, shot: null };
  }

  return {
    apply: apply,
    autopilot: autopilot,
    finishAuto: finishAuto,
    releaseAll: releaseAll,
  };
})();

window.GobbleShots = GobbleShots;
