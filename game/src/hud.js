// Gobble Run 3D — the DOM layer: HUD, menus, shop, end screens, toasts.
// The 3D canvas shows the farm; everything the player reads lives in the
// DOM above it: score, distance, hearts, feathers, corn, stamina, the
// farmer's closeness, the dinner bell, and the shop between stages.

const GobbleHud = (function () {
  function el(id) { return document.getElementById(id); }

  function hearts(n) {
    let s = '';
    for (let i = 0; i < 3; i++) s += i < n ? '♥' : '♡';
    return s;
  }

  function render(state) {
    const hud = el('hud');
    if (!hud) return;
    hud.style.display = state.mode === 'play' ? 'block' : 'none';
    const gobble = el('gobble-btn');
    if (gobble) gobble.style.display = state.mode === 'play' ? 'block' : 'none';
    if (state.mode !== 'play') return;
    el('hud-score').textContent = 'Score ' + Math.floor(state.score);
    el('hud-dist').textContent = Math.floor(state.totalDistance) + ' m';
    el('hud-hearts').textContent = hearts(state.hearts) + (state.shield ? ' 🛡' : '');
    el('hud-feathers').textContent = '◆ ' + state.feathers + '/9';
    el('hud-corn').textContent = '🌽 ' + state.corn;
    el('hud-stage').textContent = GobbleConfig.stages[state.stageIndex % 3].name + (state.endless ? ' · Endless' : '');
    const stamina = el('hud-stamina');
    stamina.style.width = Math.round(state.player.stamina) + '%';
    stamina.style.background = state.player.stamina < 25 ? '#e84a4a' : '#ffd94a';
    // The farmer meter: how close Bramwell is, from safe green to caught red.
    const gap = state.chaser.gap;
    const closeness = 1 - Math.max(0, Math.min(1, gap / 20));
    const farmer = el('hud-farmer');
    farmer.style.width = Math.round(closeness * 100) + '%';
    farmer.style.background = closeness > 0.75 ? '#e84a4a' : closeness > 0.45 ? '#ff9a3c' : '#7ab85a';
    el('hud-farmer-label').textContent = state.player.hidden ? 'HIDDEN' : (closeness > 0.75 ? 'HE IS CLOSE!' : 'Farmer');
    el('hud-bell').textContent = state.bellRang ? '🔔 RANG!' : '🔔 ' + Math.ceil(state.bellLeft) + 's';
    el('hud-hidden').style.display = state.player.hidden ? 'block' : 'none';
    el('hud-sprint').style.display = state.player.sprinting ? 'block' : 'none';
  }

  function toast(message) {
    const t = el('toast');
    if (!t) return;
    t.textContent = message;
    t.style.opacity = '1';
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.style.opacity = '0'; }, 2600);
  }

  function flashHit() {
    const f = el('hit-flash');
    if (!f) return;
    f.style.opacity = '0.45';
    setTimeout(function () { f.style.opacity = '0'; }, 180);
  }

  function showIntro(name, sub) {
    el('intro-title').textContent = name;
    el('intro-sub').textContent = sub;
    el('intro-card').style.display = 'block';
    el('hud').style.display = 'none';
  }

  function hideIntro() { el('intro-card').style.display = 'none'; }

  function showShop(state) {
    const list = el('shop-list');
    list.innerHTML = '';
    GobbleConfig.shop.forEach(function (item, i) {
      const level = state.upgrades[item.id];
      const row = document.createElement('div');
      row.className = 'shop-row';
      const next = level >= 3 ? 'MAX' : '🌽 ' + item.cost[level];
      row.innerHTML = '<span class="shop-key">' + (i + 1) + '</span>' +
        '<span class="shop-name">' + item.name + '</span>' +
        '<span class="shop-level">' + '●'.repeat(level) + '○'.repeat(3 - level) + '</span>' +
        '<span class="shop-desc">' + item.desc + '</span>' +
        '<span class="shop-cost">' + next + '</span>';
      row.addEventListener('click', function () { GobbleGame.buyUpgrade(state, i); });
      list.appendChild(row);
    });
    el('shop-corn').textContent = 'Your corn: 🌽 ' + state.corn;
    el('shop-screen').style.display = 'block';
  }

  function renderShop(state) {
    // Re-render the shop after a purchase, keeping the screen open.
    if (el('shop-screen').style.display === 'block') showShop(state);
  }

  function hideShop() { el('shop-screen').style.display = 'none'; }

  function showEnd(escaped, reason, state) {
    el('end-title').textContent = escaped ? 'FREEDOM!' : 'CAUGHT!';
    el('end-title').style.color = escaped ? '#ffd94a' : '#ff6a5a';
    el('end-reason').textContent = escaped
      ? 'Pip slipped through the gate into the moonlit hills. Dinner is cancelled.'
      : reason + '. Tonight, Pip is dinner.';
    el('end-stats').innerHTML =
      'Score <b>' + Math.floor(state.score) + '</b> · Distance <b>' + Math.floor(state.totalDistance) + ' m</b><br>' +
      'Corn <b>' + state.corn + '</b> · Golden feathers <b>' + state.feathers + '/9</b> · Near misses <b>' + state.nearMiss + '</b>';
    el('end-continue').textContent = escaped ? 'Keep running — endless mode (Enter)' : 'Run again (Enter)';
    el('end-screen').style.display = 'block';
    el('hud').style.display = 'none';
  }

  function hideEnd() { el('end-screen').style.display = 'none'; }

  function showPause(show) {
    el('pause-screen').style.display = show ? 'block' : 'none';
  }

  return {
    render: render,
    toast: toast,
    flashHit: flashHit,
    showIntro: showIntro,
    hideIntro: hideIntro,
    showShop: showShop,
    renderShop: renderShop,
    hideShop: hideShop,
    showEnd: showEnd,
    hideEnd: hideEnd,
    showPause: showPause,
  };
})();

window.GobbleHud = GobbleHud;
