// Gobble Run 3D — the world: three stages of farm, built from a seed.
// Each stage is a 400-metre track of lanes, hazards, corn lines, golden
// feathers, bushes to hide in and scenery that scrolls past. The world
// builds meshes once per stage and recycles the scenery behind the camera.

const GobbleWorld = (function () {
  // What each hazard means in play.
  const HAZARDS = {
    fence: { tall: true, w: 2.0, h: 1.1, jumpable: false, builder: 'fence' },
    hay: { tall: true, w: 1.6, h: 1.5, jumpable: false, builder: 'hayBale' },
    pumpkin: { tall: false, w: 1.0, h: 0.9, jumpable: true, builder: 'pumpkin' },
    stalk: { tall: true, w: 1.4, h: 2.4, jumpable: false, builder: 'cornStalk' },
    scarecrow: { tall: true, w: 1.2, h: 2.4, jumpable: false, builder: 'scarecrow' },
    branch: { tall: false, w: 2.2, h: 0.7, jumpable: true, builder: 'branch' },
    knife: { tall: false, w: 0.5, h: 1.6, jumpable: true, builder: 'knife' },
    oven: { tall: true, w: 2.0, h: 1.8, jumpable: false, builder: 'oven' },
    cart: { tall: true, w: 1.9, h: 1.2, jumpable: false, builder: 'cart' },
  };

  function buildStage(scene, stageIndex, seed) {
    const cfg = GobbleConfig.stages[stageIndex];
    const rng = GobbleRandom(seed + stageIndex * 7919);
    const group = new THREE.Group();
    scene.add(group);

    // Ground: one long strip of dirt track with grass on either side.
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(60, GobbleConfig.stageLength + 120),
      new THREE.MeshLambertMaterial({ color: cfg.ground })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -GobbleConfig.stageLength / 2);
    ground.receiveShadow = true;
    group.add(ground);

    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(8.4, GobbleConfig.stageLength + 120),
      new THREE.MeshLambertMaterial({ color: 0x6e5230 })
    );
    track.rotation.x = -Math.PI / 2;
    track.position.set(0, 0.02, -GobbleConfig.stageLength / 2);
    track.receiveShadow = true;
    group.add(track);

    // The barn watches over stage one; the gate waits at the end of three.
    if (stageIndex === 0) {
      const barn = GobbleArt.barn();
      barn.position.set(-9, 0, -30);
      group.add(barn);
    }
    if (stageIndex === 2) {
      const gate = GobbleArt.gate();
      gate.position.set(0, 0, -GobbleConfig.stageLength - 4);
      group.add(gate);
    }

    // Scenery: trees, stalks and fences marching down both sides.
    const scenery = [];
    for (let z = -10; z > -GobbleConfig.stageLength - 40; z -= rng.range(6, 12)) {
      const side = rng.chance(0.5) ? -1 : 1;
      const kind = rng.pick(['tree', 'cornStalk', 'fence', 'pumpkin', 'tree']);
      let prop;
      if (kind === 'tree') prop = GobbleArt.tree();
      else if (kind === 'cornStalk') prop = GobbleArt.cornStalk();
      else if (kind === 'fence') prop = GobbleArt.fence();
      else prop = GobbleArt.pumpkin();
      prop.position.set(side * rng.range(6, 14), 0, z);
      prop.rotation.y = rng.range(0, Math.PI * 2);
      group.add(prop);
      scenery.push(prop);
    }

    // The moon hangs low and big, and the stars come out. Both are
    // repositioned every frame to follow the player, so the night sky
    // never runs out ahead of Pip.
    const moon = GobbleArt.moon();
    moon.position.set(-26, 14, -120);
    group.add(moon);
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 220; i++) {
      starPos.push(rng.range(-90, 90), rng.range(18, 70), rng.range(-220, -40));
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.55, fog: false }));
    group.add(stars);

    // --- The track itself: hazards, corn, feathers, bushes, power-ups. ---
    const hazards = [];
    let z = -26;
    const gap = cfg.hazardGap;
    while (z > -GobbleConfig.stageLength + 24) {
      const type = rng.pick(cfg.hazards);
      const def = HAZARDS[type];
      const lane = rng.int(0, 2);
      // Never block all three lanes at once: leave one lane open.
      const hazard = { type: type, def: def, lane: lane, z: z, mesh: null, hit: false, passed: false };
      const built = GobbleArt[def.builder]();
      built.position.set(GobbleConfig.laneX[lane], 0, z);
      group.add(built);
      hazard.mesh = built;
      hazards.push(hazard);
      // A second hazard on another lane, sometimes, for a real choice.
      if (rng.chance(0.35)) {
        const lane2 = (lane + rng.int(1, 2)) % 3;
        const type2 = rng.pick(cfg.hazards);
        const def2 = HAZARDS[type2];
        const built2 = GobbleArt[def2.builder]();
        built2.position.set(GobbleConfig.laneX[lane2], 0, z - rng.range(2, 5));
        group.add(built2);
        hazards.push({ type: type2, def: def2, lane: lane2, z: z - 3, mesh: built2, hit: false, passed: false });
      }
      z -= rng.range(gap[0], gap[1]);
    }

    const corn = [];
    for (let i = 0; i < cfg.cornLines; i++) {
      const lineZ = -40 - i * (GobbleConfig.stageLength / cfg.cornLines) - rng.range(0, 12);
      const lane = rng.int(0, 2);
      for (let j = 0; j < 4; j++) {
        const cob = GobbleArt.cornCob();
        cob.position.set(GobbleConfig.laneX[lane], 0.55, lineZ - j * 1.4);
        group.add(cob);
        corn.push({ z: lineZ - j * 1.4, lane: lane, mesh: cob, taken: false });
      }
    }

    const feathers = [];
    for (let i = 0; i < cfg.feathers; i++) {
      const fz = -90 - i * 120 - rng.range(0, 30);
      const lane = rng.int(0, 2);
      const f = GobbleArt.feather();
      f.position.set(GobbleConfig.laneX[lane], 1.1, fz);
      group.add(f);
      feathers.push({ z: fz, lane: lane, mesh: f, taken: false });
    }

    const bushes = [];
    for (let i = 0; i < cfg.bushes; i++) {
      const bz = -60 - i * (GobbleConfig.stageLength / cfg.bushes) - rng.range(0, 20);
      const lane = rng.int(0, 2);
      const b = GobbleArt.bush();
      b.position.set(GobbleConfig.laneX[lane], 0, bz);
      group.add(b);
      bushes.push({ z: bz, lane: lane, mesh: b });
    }

    const powerups = [];
    const powerKinds = ['wings', 'shield', 'heart'];
    for (let i = 0; i < 3; i++) {
      const pz = -140 - i * 120;
      const lane = rng.int(0, 2);
      const p = GobbleArt.powerup(powerKinds[i]);
      p.position.set(GobbleConfig.laneX[lane], 1.2, pz);
      group.add(p);
      powerups.push({ z: pz, lane: lane, kind: powerKinds[i], mesh: p, taken: false });
    }

    // Falling knives in the final chase: the farmer throws them ahead.
    const rain = [];

    return {
      group: group,
      cfg: cfg,
      hazards: hazards,
      corn: corn,
      feathers: feathers,
      bushes: bushes,
      powerups: powerups,
      rain: rain,
      scenery: scenery,
      moon: moon,
      stars: stars,
      dispose: function () {
        scene.remove(group);
        group.traverse(function (child) {
          if (child.geometry) child.geometry.dispose();
        });
      },
    };
  }

  // Spawn a falling knife ahead of the player during the final chase.
  function spawnKnifeRain(stage, z, lane) {
    const knife = GobbleArt.knife();
    knife.position.set(GobbleConfig.laneX[lane], 7, z);
    knife.rotation.x = Math.PI;
    stage.group.add(knife);
    const entry = { z: z, lane: lane, mesh: knife, vy: 0, done: false };
    stage.rain.push(entry);
    return entry;
  }

  return { buildStage: buildStage, spawnKnifeRain: spawnKnifeRain, HAZARDS: HAZARDS };
})();

window.GobbleWorld = GobbleWorld;
