// Gobble Run 3D — the chasers: Farmer Bramwell and Biscuit the dog.
// The farmer runs behind Pip with a lantern and a net. Every stumble lets
// him gain ground; clean running and corn push him back. When the dinner
// bell rings he hunts harder, and in the final chase he sprints. Biscuit
// patrols the lanes ahead and cuts across Pip's path; touching him costs
// a stumble, and his bark warns you first.

const GobbleChaser = (function () {
  function create(scene) {
    const farmer = GobbleArt.farmer();
    scene.add(farmer);
    const dog = GobbleArt.dog();
    scene.add(dog);
    // One warm light follows the farmer's lantern through the night.
    const lanternLight = new THREE.PointLight(0xffb45a, 1.4, 14, 1.6);
    scene.add(lanternLight);
    return {
      farmer: farmer,
      dog: dog,
      lanternLight: lanternLight,
      gap: GobbleConfig.farmerStartGap,
      dogLane: 1,
      dogTargetLane: 1,
      dogZ: -30,
      dogPhase: 0,
      barked: false,
      runPhase: 0,
    };
  }

  function reset(chaser, upgrades) {
    chaser.gap = GobbleConfig.farmerStartGap + 2 * (upgrades.repellent || 0);
    chaser.dogLane = 1;
    chaser.dogTargetLane = 1;
    chaser.dogZ = -30;
    chaser.barked = false;
  }

  // Returns 'caught' when the farmer reaches Pip, else null.
  function update(chaser, player, dt, now, state) {
    const cfg = GobbleConfig;
    // The farmer gains ground on his own, faster after the bell, and much
    // faster in the final chase; sprinting is loud and helps him hear Pip.
    // Clean running and hiding push him back. The gap is the distance
    // between them: it shrinks as he gains, grows as Pip pulls away.
    let gain = cfg.farmerBaseGain;
    if (state.bellRang) gain += cfg.bellRageGain;
    if (state.finalChase) gain += cfg.farmerSprintGain;
    if (player.sprinting) gain *= 1.15;
    if (player.hidden) gain *= 0.25;
    chaser.gap -= gain * dt;
    chaser.gap += cfg.cleanPushback * dt * (player.sprinting ? 0.4 : 1);
    chaser.gap = Math.max(0, Math.min(26, chaser.gap));

    // Pose the farmer: behind Pip by the gap, running a step to the side
    // so the camera can see both the hunter and the hunted.
    const f = chaser.farmer;
    f.position.set(player.x * 0.55 + 1.7, 0, player.z + chaser.gap);
    f.rotation.y = 0;
    chaser.runPhase += dt * 9;
    f.position.y = Math.abs(Math.sin(chaser.runPhase)) * 0.12;
    f.userData.lantern.rotation.z = Math.sin(now * 3) * 0.3;
    chaser.lanternLight.position.set(f.position.x - 0.6, 1.8, f.position.z - 0.2);

    // Biscuit runs the track a little slower than Pip, weaving across the
    // lanes. Pip gains on him, must dodge him, and he falls back to run
    // ahead again once Pip slips past.
    const dogSpeed = state.speed * 0.7;
    chaser.dogZ -= dogSpeed * dt;
    if (chaser.dogZ > player.z + 3) {
      chaser.dogZ = player.z - 35;
      chaser.dogTargetLane = Math.floor(Math.random() * 3);
      chaser.barked = false;
    }
    chaser.dogPhase += dt;
    if (chaser.dogPhase > 2.2) {
      chaser.dogPhase = 0;
      chaser.dogTargetLane = Math.floor(Math.random() * 3);
      chaser.barked = false;
    }
    const targetX = GobbleConfig.laneX[chaser.dogTargetLane];
    const dogX = chaser.dog.position.x;
    chaser.dog.position.x = dogX + Math.max(-4 * dt, Math.min(4 * dt, targetX - dogX));
    chaser.dog.position.z = chaser.dogZ;
    chaser.dog.rotation.y = Math.max(-0.5, Math.min(0.5, (targetX - dogX) * 0.3));
    chaser.dog.position.y = Math.abs(Math.sin(now * 10)) * 0.1;

    if (chaser.gap < 0.8) return 'caught';
    return null;
  }

  return { create: create, reset: reset, update: update };
})();

window.GobbleChaser = GobbleChaser;
