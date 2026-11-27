// Gobble Run's renderer: every pixel of the game, drawn by hand on one
// canvas. The world owns the facts; this file owns the look — the autumn
// farm, Pip the turkey, Farmer Bramwell, Biscuit the dog, the HUD, and every
// menu screen. Nothing is loaded from a file: all art is canvas drawing.
import { GROUND_Y, PALETTE, UPGRADES, VIEW, ZONE_LENGTH_M, ZONES, upgradeCost } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function star(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function heartShape(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.45, x - s * 0.45, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.45, x, y + s * 0.35);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align, weight, font) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 'bold'} ${size}px ${font || 'Trebuchet MS, sans-serif'}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    const ox = (canvas.width - VIEW.width * scale) / 2;
    const oy = (canvas.height - VIEW.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return scale;
  }

  function scrollX(state) {
    return state.distanceM * 40;
  }

  // ---- backgrounds ----
  function drawSky(state) {
    const z = ZONES[state.zoneIndex % ZONES.length];
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    grad.addColorStop(0, z.sky[0]);
    grad.addColorStop(1, z.sky[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y);
    if (z.id === 'kitchen') {
      // Indoors: a warm wall and a big window onto the yard.
      ctx.fillStyle = '#a86a42';
      ctx.fillRect(0, 0, VIEW.width, GROUND_Y);
      ctx.fillStyle = '#7a4a30';
      ctx.fillRect(0, 0, VIEW.width, 26);
      ctx.fillStyle = '#ffe9b0';
      rr(ctx, 830, 90, 330, 260, 14);
      ctx.fill();
      ctx.fillStyle = '#8ec8ee';
      rr(ctx, 844, 104, 302, 232, 8);
      ctx.fill();
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath();
      ctx.arc(1090, 150, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7fae4e';
      ctx.fillRect(844, 280, 302, 56);
      ctx.fillStyle = '#7a4a30';
      ctx.fillRect(986, 104, 14, 232);
      ctx.fillRect(844, 210, 302, 14);
      return;
    }
    // Sun with soft rays.
    const sx = 1120;
    const sy = 96;
    ctx.fillStyle = 'rgba(255, 236, 160, 0.5)';
    ctx.beginPath();
    ctx.arc(sx, sy, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(sx, sy, 52, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const cx = 200 - (scrollX(state) * 0.05) % 1400;
    for (const off of [0, 460, 900]) {
      const x = ((cx + off + 1400) % 1400) - 60;
      ellipse(ctx, x, 110, 70, 22, 'rgba(255,255,255,0.85)');
      ellipse(ctx, x + 46, 118, 52, 18, 'rgba(255,255,255,0.85)');
    }
  }

  function drawFarLayer(state) {
    const z = ZONES[state.zoneIndex % ZONES.length];
    if (z.id === 'kitchen') return; // the kitchen wall already covers the sky
    const off = (scrollX(state) * 0.25) % 320;
    ctx.fillStyle = z.id === 'highway' ? '#b09a7e' : '#8aa86b';
    for (let x = -320 - off; x < VIEW.width + 320; x += 320) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.quadraticCurveTo(x + 160, GROUND_Y - 130, x + 320, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    if (z.id === 'pineforest') {
      ctx.fillStyle = '#3f6b3a';
      for (let x = -off; x < VIEW.width + 80; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, GROUND_Y - 60);
        ctx.lineTo(x + 26, GROUND_Y - 170);
        ctx.lineTo(x + 52, GROUND_Y - 60);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawMidLayer(state) {
    const z = ZONES[state.zoneIndex % ZONES.length];
    if (z.id === 'kitchen') return;
    const off = (scrollX(state) * 0.5) % 480;
    if (z.id === 'barnyard') {
      for (let x = -off; x < VIEW.width + 480; x += 480) {
        drawBarn(x + 60, GROUND_Y - 150);
        drawTree(x + 340, GROUND_Y - 40);
      }
    } else if (z.id === 'cornfield') {
      // A ragged field, not a fence: stalks at varied heights so the
      // rows read as a field with depth. The height is a pure function
      // of the stalk's world position, so it is stable while scrolling.
      ctx.fillStyle = '#4a7a2e';
      for (let x = -off; x < VIEW.width + 84; x += 84) {
        const wx = x + scrollX(state) * 0.5;
        const i = Math.floor(wx / 84);
        const h = 140 + ((Math.abs(i * 2654435761) % 100) / 100) * 70;
        ctx.fillRect(x, GROUND_Y - h, 14, h);
        ellipse(ctx, x + 7, GROUND_Y - h - 8, 26, 12, '#5d8a3c');
        ellipse(ctx, x + 20, GROUND_Y - h + 40, 20, 10, '#5d8a3c');
      }
    } else if (z.id === 'riverbank') {
      ctx.fillStyle = '#5fa8d8';
      ctx.fillRect(0, GROUND_Y - 34, VIEW.width, 34);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let x = -((scrollX(state) * 0.7) % 90); x < VIEW.width; x += 90) {
        ctx.fillRect(x, GROUND_Y - 22, 44, 4);
      }
    } else if (z.id === 'highway') {
      ctx.fillStyle = '#8a8a92';
      for (let x = -off; x < VIEW.width + 480; x += 480) {
        ctx.fillRect(x + 120, GROUND_Y - 260, 8, 260);
        ctx.fillStyle = '#ffd94a';
        ctx.beginPath();
        ctx.arc(x + 124, GROUND_Y - 272, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a8a92';
      }
    }
  }

  function drawBarn(x, y) {
    ctx.fillStyle = '#a83a2a';
    ctx.fillRect(x, y, 170, 150);
    ctx.fillStyle = '#7a2a1e';
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + 85, y - 70);
    ctx.lineTo(x + 182, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.fillRect(x + 62, y + 78, 46, 72);
    ctx.strokeStyle = '#7a2a1e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 62, y + 78);
    ctx.lineTo(x + 108, y + 150);
    ctx.moveTo(x + 108, y + 78);
    ctx.lineTo(x + 62, y + 150);
    ctx.stroke();
  }

  function drawTree(x, y) {
    ctx.fillStyle = '#6b421e';
    ctx.fillRect(x - 8, y - 70, 16, 70);
    ellipse(ctx, x, y - 96, 52, 44, '#4a7a2e');
    ellipse(ctx, x - 34, y - 70, 30, 24, '#5d8a3c');
    ellipse(ctx, x + 34, y - 70, 30, 24, '#5d8a3c');
  }

  function drawGround(state) {
    const z = ZONES[state.zoneIndex % ZONES.length];
    ctx.fillStyle = z.ground;
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = z.grass;
    ctx.fillRect(0, GROUND_Y, VIEW.width, 14);
    if (z.id === 'highway') {
      ctx.fillStyle = '#3a3a42';
      ctx.fillRect(0, GROUND_Y + 14, VIEW.width, VIEW.height - GROUND_Y - 14);
      ctx.fillStyle = '#ffd94a';
      const off = scrollX(state) % 120;
      for (let x = -off; x < VIEW.width; x += 120) {
        ctx.fillRect(x, GROUND_Y + 52, 60, 8);
      }
    } else if (z.id === 'riverbank') {
      ctx.fillStyle = '#5fa8d8';
      ctx.fillRect(0, GROUND_Y + 14, VIEW.width, 26);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      const off = scrollX(state) % 90;
      for (let x = -off; x < VIEW.width; x += 90) {
        ellipse(ctx, x, GROUND_Y + 46, 26, 7, 'rgba(0,0,0,0.12)');
      }
    }
  }

  // ---- the turkey ----
  function drawTurkey(state, opts) {
    const p = state.player;
    const t = state.time;
    const ducking = opts && opts.ducking !== undefined ? opts.ducking : p.ducking;
    const h = ducking ? 44 : 76;
    const w = 64;
    const cx = p.x + w / 2;
    const feetY = p.y + 76;
    const squash = p.squash || 0;
    ctx.save();
    if (state.invulnerable > 0 && Math.floor(t * 12) % 2 === 0 && !(opts && opts.noBlink)) ctx.globalAlpha = 0.35;
    ctx.translate(cx, feetY);
    ctx.scale(1 - squash * 0.5, 1 + squash);
    const legSwing = p.onGround ? Math.sin(p.runPhase * 2) * 10 : 6;
    // Tail fan.
    ctx.fillStyle = PALETTE.feather;
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.translate(-26, -46);
      ctx.rotate(i * 0.32 - 0.5 + Math.sin(t * 3 + i) * 0.05);
      ellipse(ctx, 0, -26, 9, 30, i === 0 ? PALETTE.turkeyLight : PALETTE.feather);
      ctx.restore();
    }
    // Legs.
    ctx.strokeStyle = '#e8a13a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-8 + legSwing, 0);
    ctx.moveTo(8, -14);
    ctx.lineTo(8 - legSwing, 0);
    ctx.stroke();
    // Body.
    const bodyY = ducking ? -26 : -40;
    ellipse(ctx, 0, bodyY, 30, ducking ? 20 : 26, PALETTE.turkeyBody);
    ellipse(ctx, 8, bodyY + 6, 20, 16, PALETTE.turkeyLight);
    // Wing, flapping when airborne.
    const flap = p.onGround ? Math.sin(p.runPhase * 2) * 0.12 : Math.sin(t * 22) * 0.7;
    ctx.save();
    ctx.translate(-4, bodyY - 2);
    ctx.rotate(-0.3 + flap);
    ellipse(ctx, -6, 0, 20, 11, PALETTE.turkeyDark);
    ctx.restore();
    // Neck and head.
    const headX = ducking ? 22 : 24;
    const headY = ducking ? bodyY - 12 : bodyY - 34;
    ctx.strokeStyle = PALETTE.turkeyBody;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(14, bodyY - 12);
    ctx.lineTo(headX, headY + 8);
    ctx.stroke();
    ellipse(ctx, headX, headY, 13, 12, PALETTE.turkeyBody);
    // Beak, wattle, eye.
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(headX + 10, headY - 2);
    ctx.lineTo(headX + 26, headY + 3);
    ctx.lineTo(headX + 10, headY + 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ellipse(ctx, headX + 12, headY + 10, 4, 7, PALETTE.wattle);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(headX + 4, headY - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(headX + 5, headY - 4, 2, 0, Math.PI * 2);
    ctx.fill();
    // Speed wings trail.
    if (state.wings > 0) {
      ctx.fillStyle = 'rgba(159, 216, 255, 0.5)';
      ellipse(ctx, -34, bodyY, 16, 9, 'rgba(159,216,255,0.5)');
      ellipse(ctx, -46, bodyY + 4, 11, 7, 'rgba(159,216,255,0.35)');
    }
    ctx.restore();
  }

  function drawFarmer(state) {
    const x = state.farmerX ? state.farmerX() : 0;
    const t = state.time;
    const close = state.farmer >= 75;
    ctx.save();
    ctx.translate(x, GROUND_Y);
    if (close) {
      ctx.fillStyle = '#d43d2a';
      ctx.font = 'bold 26px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 40, -190);
    }
    const swing = Math.sin(t * 14) * 8;
    // Legs (overalls).
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.lineTo(-6 + swing, 0);
    ctx.moveTo(0, -64);
    ctx.lineTo(6 - swing, 0);
    ctx.stroke();
    // Body: checked shirt and overalls.
    ctx.fillStyle = PALETTE.farmerShirt;
    rr(ctx, -26, -128, 52, 70, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(-22, -84, 44, 26);
    // Arms pumping, one holding the net.
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-22, -116);
    ctx.lineTo(-40, -92 + swing);
    ctx.moveTo(22, -116);
    ctx.lineTo(40, -96 - swing);
    ctx.stroke();
    ctx.strokeStyle = '#8a8a92';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(52, -108, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(38, -96);
    ctx.lineTo(62, -120);
    ctx.moveTo(62, -96);
    ctx.lineTo(38, -120);
    ctx.stroke();
    // Head and straw hat.
    ellipse(ctx, 0, -146, 20, 19, '#e8b98a');
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(6, -150, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(7, -150, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerHat;
    ellipse(ctx, 0, -160, 34, 8, PALETTE.farmerHat);
    ctx.fillRect(-16, -182, 32, 24);
    ctx.restore();
  }

  function drawDog(state) {
    const dog = state.dog;
    if (!dog) return;
    const t = state.time;
    ctx.save();
    ctx.translate(dog.x + 37, dog.y + 46);
    const swing = Math.sin(t * 18) * 9;
    ctx.strokeStyle = '#7a5228';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(-18 + swing, 0);
    ctx.moveTo(18, -14);
    ctx.lineTo(18 - swing, 0);
    ctx.stroke();
    ellipse(ctx, 0, -24, 34, 16, PALETTE.dog);
    // Tail wagging.
    ctx.strokeStyle = PALETTE.dog;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-32, -30);
    ctx.quadraticCurveTo(-46, -44 + Math.sin(t * 16) * 8, -40, -52);
    ctx.stroke();
    // Head, ear, tongue.
    ellipse(ctx, 34, -30, 16, 13, PALETTE.dog);
    ellipse(ctx, 26, -40, 7, 11, '#7a5228');
    ctx.fillStyle = '#e86a7a';
    rr(ctx, 44, -26, 14, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(40, -34, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (dog.phase === 'telegraph') {
      ctx.fillStyle = '#d43d2a';
      ctx.font = 'bold 24px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 34, -58);
    }
    ctx.restore();
  }

  // ---- entities ----
  function drawEntity(state, e) {
    const bobY = e.bob !== undefined ? Math.sin(e.bob) * 4 : 0;
    const x = e.x;
    const y = e.y + bobY;
    switch (e.kind) {
      case 'fence': {
        ctx.fillStyle = '#8a5a2e';
        ctx.fillRect(x, y, 8, e.h);
        ctx.fillRect(x + e.w - 8, y, 8, e.h);
        ctx.fillRect(x - 6, y + 12, e.w + 12, 8);
        ctx.fillRect(x - 6, y + 36, e.w + 12, 8);
        break;
      }
      case 'haybale': {
        ctx.fillStyle = '#e8c25a';
        ctx.beginPath();
        ctx.arc(x + e.w / 2, y + e.h / 2, e.h / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b8933a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x + e.w / 2, y + e.h / 2, e.h / 3, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'pumpkin': {
        ctx.save();
        ctx.translate(x + e.w / 2, y + e.h / 2);
        ctx.rotate(e.rot || 0);
        ellipse(ctx, 0, 0, 27, 25, '#e8762a');
        ctx.strokeStyle = '#c85a1a';
        ctx.lineWidth = 3;
        for (const dx of [-12, 0, 12]) {
          ctx.beginPath();
          ctx.ellipse(dx, 0, 5, 22, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#4a7a2e';
        ctx.fillRect(-3, -32, 6, 12);
        ctx.restore();
        break;
      }
      case 'stalk': {
        ctx.fillStyle = '#4a7a2e';
        ctx.fillRect(x + 16, y, 12, e.h);
        ctx.fillStyle = '#5d8a3c';
        ellipse(ctx, x + 10, y + 30, 22, 9, '#5d8a3c');
        ellipse(ctx, x + 34, y + 60, 22, 9, '#5d8a3c');
        ellipse(ctx, x + 22, y + 18, 10, 20, '#ffd94a');
        break;
      }
      case 'scarecrow': {
        ctx.strokeStyle = '#6b421e';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(x + 29, y + 20);
        ctx.lineTo(x + 29, y + e.h);
        ctx.moveTo(x + 4, y + 44);
        ctx.lineTo(x + 54, y + 44);
        ctx.stroke();
        ctx.fillStyle = '#c94a3a';
        rr(ctx, x + 8, y + 34, 42, 44, 6);
        ctx.fill();
        ellipse(ctx, x + 29, y + 12, 14, 13, '#e8b98a');
        ctx.fillStyle = '#7a5a2e';
        ellipse(ctx, x + 29, y + 2, 24, 7, '#7a5a2e');
        ctx.fillRect(x + 19, y - 14, 20, 16);
        break;
      }
      case 'gap': {
        ctx.fillStyle = '#3a7ab8';
        ctx.fillRect(x, GROUND_Y, e.w, 34);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(x + 6, GROUND_Y + 6, e.w - 12, 3);
        break;
      }
      case 'log': {
        ctx.fillStyle = '#8a5a2e';
        rr(ctx, x, y, e.w, e.h, 12);
        ctx.fill();
        ctx.fillStyle = '#c98f4e';
        ctx.beginPath();
        ctx.arc(x + 12, y + 13, 9, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'stone': {
        ctx.fillStyle = '#8a8a92';
        ellipse(ctx, x + e.w / 2, y + e.h / 2, e.w / 2, e.h / 2, '#8a8a92');
        ctx.fillStyle = '#a8a8b0';
        ellipse(ctx, x + e.w / 2 - 6, y + e.h / 2 - 4, e.w / 4, e.h / 4, '#a8a8b0');
        break;
      }
      case 'branch': {
        ctx.fillStyle = '#6b421e';
        ctx.fillRect(x, y + 8, e.w, e.h - 16);
        ctx.fillStyle = '#3f6b3a';
        ellipse(ctx, x + 30, y - 6, 30, 14, '#3f6b3a');
        ellipse(ctx, x + 110, y - 8, 34, 15, '#3f6b3a');
        break;
      }
      case 'pinecone': {
        ctx.save();
        ctx.translate(x + 15, y + 19);
        ctx.rotate(state.time * 4);
        ellipse(ctx, 0, 0, 13, 17, '#7a4a22');
        ctx.strokeStyle = '#5d3a18';
        ctx.lineWidth = 2;
        for (const dy of [-8, 0, 8]) {
          ctx.beginPath();
          ctx.moveTo(-10, dy);
          ctx.lineTo(10, dy);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'car': {
        ctx.fillStyle = '#d43d2a';
        rr(ctx, x, y + 18, e.w, 44, 12);
        ctx.fill();
        ctx.fillStyle = '#c94a3a';
        rr(ctx, x + 30, y, 84, 30, 10);
        ctx.fill();
        ctx.fillStyle = '#bfe8ff';
        ctx.fillRect(x + 42, y + 6, 26, 18);
        ctx.fillRect(x + 76, y + 6, 26, 18);
        drawWheel(x + 34, GROUND_Y - 2, state);
        drawWheel(x + e.w - 34, GROUND_Y - 2, state);
        break;
      }
      case 'truck': {
        ctx.fillStyle = '#4a7a9e';
        rr(ctx, x, y + 8, 150, 84, 6);
        ctx.fill();
        ctx.fillStyle = '#e8a13a';
        rr(ctx, x + 150, y + 30, 70, 62, 8);
        ctx.fill();
        ctx.fillStyle = '#bfe8ff';
        ctx.fillRect(x + 176, y + 38, 26, 20);
        drawWheel(x + 36, GROUND_Y - 2, state);
        drawWheel(x + 120, GROUND_Y - 2, state);
        drawWheel(x + e.w - 30, GROUND_Y - 2, state);
        break;
      }
      case 'cone': {
        ctx.fillStyle = '#e8762a';
        ctx.beginPath();
        ctx.moveTo(x + 20, y);
        ctx.lineTo(x + 36, y + e.h);
        ctx.lineTo(x + 4, y + e.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 12, y + 20, 16, 8);
        break;
      }
      case 'knife': {
        ctx.save();
        ctx.translate(x + 26, y + 8);
        if (e.thrown) ctx.rotate(Math.atan2(e.vy, e.vx) + state.time * 10);
        ctx.fillStyle = '#d8dce2';
        ctx.beginPath();
        ctx.moveTo(-26, -5);
        ctx.lineTo(8, -7);
        ctx.lineTo(26, 0);
        ctx.lineTo(8, 7);
        ctx.lineTo(-26, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3a2a1a';
        ctx.fillRect(-26, -6, 14, 12);
        ctx.restore();
        break;
      }
      case 'oven': {
        ctx.fillStyle = '#5a5a62';
        rr(ctx, x, y, e.w, e.h, 8);
        ctx.fill();
        ctx.fillStyle = e.hot ? '#ff7a2a' : '#8a4a2a';
        rr(ctx, x + 16, y + 10, e.w - 32, 30, 4);
        ctx.fill();
        ctx.fillStyle = e.hot ? '#ffd94a' : '#5a3a22';
        ctx.fillRect(x + 26, y + 18, e.w - 52, 6);
        ctx.fillStyle = '#d8dce2';
        for (let i = 0; i < 4; i += 1) ctx.fillRect(x + 30 + i * 44, y + 44, 24, 6);
        if (e.hot) text(ctx, 'HOT!', x + e.w / 2, y - 8, 18, '#d43d2a', 'center');
        break;
      }
      case 'pot': {
        ctx.fillStyle = '#3a3a42';
        rr(ctx, x, y + 14, e.w, 46, 10);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ellipse(ctx, x + 18, y + 4, 8, 12, 'rgba(255,255,255,0.6)');
        ellipse(ctx, x + 40, y - 2, 10, 14, 'rgba(255,255,255,0.5)');
        break;
      }
      case 'corn': {
        ctx.fillStyle = '#ffd94a';
        ellipse(ctx, x + 17, y + 20, 11, 17, '#ffd94a');
        ctx.strokeStyle = '#e8b13a';
        ctx.lineWidth = 2;
        for (const dy of [-8, 0, 8]) {
          ctx.beginPath();
          ctx.moveTo(x + 8, y + 20 + dy);
          ctx.lineTo(x + 26, y + 20 + dy);
          ctx.stroke();
        }
        ctx.fillStyle = '#5d8a3c';
        ellipse(ctx, x + 8, y + 34, 8, 5, '#5d8a3c');
        ellipse(ctx, x + 26, y + 34, 8, 5, '#5d8a3c');
        break;
      }
      case 'seed': {
        ellipse(ctx, x + 12, y + 12, 9, 7, '#e8b06a');
        break;
      }
      case 'feather': {
        ctx.save();
        ctx.translate(x + 18, y + 20);
        ctx.rotate(Math.sin(state.time * 3) * 0.3);
        ctx.fillStyle = PALETTE.gold;
        ellipse(ctx, 0, 0, 8, 18, PALETTE.gold);
        ctx.strokeStyle = '#b8933a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(0, 18);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'wing': {
        ctx.fillStyle = 'rgba(159,216,255,0.35)';
        ctx.beginPath();
        ctx.arc(x + 22, y + 22, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ellipse(ctx, x + 22, y + 22, 16, 8, '#fff');
        ellipse(ctx, x + 16, y + 14, 10, 6, '#dfeeff');
        break;
      }
      case 'shield': {
        ctx.fillStyle = '#4a90d8';
        ctx.beginPath();
        ctx.moveTo(x + 22, y + 2);
        ctx.lineTo(x + 42, y + 10);
        ctx.lineTo(x + 42, y + 24);
        ctx.quadraticCurveTo(x + 42, y + 40, x + 22, y + 44);
        ctx.quadraticCurveTo(x + 2, y + 40, x + 2, y + 24);
        ctx.lineTo(x + 2, y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 20px Trebuchet MS, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('S', x + 22, y + 30);
        break;
      }
      case 'heart': {
        heartShape(ctx, x + 22, y + 22, 18, PALETTE.heart);
        break;
      }
      default:
        break;
    }
  }

  function drawWheel(x, y, state) {
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a8a92';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + 8, y);
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y + 8);
    ctx.stroke();
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'dust') {
        ctx.fillStyle = `rgba(220, 200, 160, ${a * 0.7})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * a + 1, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'feather') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.globalAlpha = a;
        ellipse(ctx, 0, 0, pt.size, pt.size * 0.55, PALETTE.feather);
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (pt.kind === 'spark') {
        ctx.fillStyle = pt.color || '#ffd94a';
        ctx.globalAlpha = a;
        star(ctx, pt.x, pt.y, pt.size, pt.color || '#ffd94a');
        ctx.globalAlpha = 1;
      } else if (pt.kind === 'leaf') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.globalAlpha = Math.min(1, a * 1.5);
        ellipse(ctx, 0, 0, pt.size, pt.size * 0.5, '#c9742a');
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
    for (const f of state.floats) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.globalAlpha = a;
      text(ctx, f.text, f.x, f.y, 20, f.color, 'center');
      ctx.globalAlpha = 1;
    }
  }

  // ---- HUD ----
  function drawHUD(state, ui) {
    const z = ZONES[state.zoneIndex % ZONES.length];
    // Top-left: score and distance.
    ctx.fillStyle = 'rgba(46, 33, 24, 0.72)';
    rr(ctx, 16, 14, 250, 74, 12);
    ctx.fill();
    text(ctx, 'SCORE', 30, 40, 17, '#ffd94a');
    text(ctx, String(Math.floor(state.score)), 30, 72, 30, '#fff6e0');
    text(ctx, `${Math.floor(state.distanceM)} m`, 180, 72, 22, '#fff6e0', 'right');
    // Top-centre: zone progress.
    ctx.fillStyle = 'rgba(46, 33, 24, 0.72)';
    rr(ctx, 470, 14, 340, 74, 12);
    ctx.fill();
    text(ctx, z.name.toUpperCase(), 640, 40, 19, '#ffd94a', 'center');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, 486, 52, 308, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    rr(ctx, 486, 52, 308 * Math.min(1, state.zoneM / ZONE_LENGTH_M), 14, 7);
    ctx.fill();
    text(ctx, state.mode === 'endless' ? 'ENDLESS' : `ZONE ${Math.min(state.zoneIndex + 1, 6)} / 6`, 640, 80, 15, '#fff6e0', 'center');
    // Top-right: corn, hearts, power-ups.
    ctx.fillStyle = 'rgba(46, 33, 24, 0.72)';
    rr(ctx, 1014, 14, 250, 74, 12);
    ctx.fill();
    ellipse(ctx, 1036, 40, 9, 13, PALETTE.corn);
    text(ctx, `× ${state.corn}`, 1052, 48, 22, '#fff6e0');
    for (let i = 0; i < state.maxLives; i += 1) {
      heartShape(ctx, 1100 + i * 30, 66, 11, i < state.lives ? PALETTE.heart : 'rgba(255,255,255,0.25)');
    }
    if (state.shield) text(ctx, 'SHIELD', 1150, 48, 14, '#9fd8ff', 'right');
    if (state.wings > 0) text(ctx, `WINGS ${state.wings.toFixed(0)}s`, 1248, 48, 14, '#9fd8ff', 'right');
    // Bottom-left: the farmer meter.
    ctx.fillStyle = 'rgba(46, 33, 24, 0.72)';
    rr(ctx, 16, 646, 300, 56, 12);
    ctx.fill();
    text(ctx, 'FARMER', 30, 670, 17, state.farmer >= 75 ? '#ff8a7a' : '#ffd94a');
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, 30, 678, 220, 12, 6);
    ctx.fill();
    ctx.fillStyle = state.farmer >= 75 ? '#d43d2a' : '#e8a13a';
    rr(ctx, 30, 678, 220 * (state.farmer / 100), 12, 6);
    ctx.fill();
    if (state.farmer >= 75) text(ctx, "HE'S CLOSE!", 258, 690, 16, '#ff8a7a');
    text(ctx, 'P pause · M mute', 1264, 694, 14, 'rgba(255,246,224,0.85)', 'right');
    if (ui && ui.muted) text(ctx, 'MUTED', 1264, 668, 14, '#ff8a7a', 'right');
  }

  function drawBanner(ui) {
    if (!ui.banner) return;
    const a = Math.min(1, ui.banner.life / 0.5, (1.6 - ui.banner.life + 0.6) / 0.6);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = 'rgba(46, 33, 24, 0.78)';
    rr(ctx, 340, 120, 600, 108, 16);
    ctx.fill();
    text(ctx, ui.banner.title, 640, 168, 40, '#ffd94a', 'center', 'bold', 'Georgia, serif');
    text(ctx, ui.banner.sub, 640, 202, 19, '#fff6e0', 'center');
    ctx.globalAlpha = 1;
  }

  function drawToasts(ui) {
    if (!ui.toasts) return;
    ui.toasts.forEach((toast, i) => {
      const y = 110 + i * 64;
      ctx.fillStyle = 'rgba(46, 33, 24, 0.85)';
      rr(ctx, 900, y, 364, 52, 12);
      ctx.fill();
      star(ctx, 926, y + 26, 14, PALETTE.gold);
      text(ctx, 'FEAT UNLOCKED!', 948, y + 22, 13, '#ffd94a');
      text(ctx, toast.name, 948, y + 42, 18, '#fff6e0');
    });
  }

  function button(x, y, w, h, label, sub, hover, disabled) {
    ctx.fillStyle = disabled ? 'rgba(120,110,100,0.9)' : hover ? '#ffe9b0' : '#fff6e0';
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#2e2118';
    ctx.lineWidth = 3;
    rr(ctx, x, y, w, h, 14);
    ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + (sub ? 2 : 8), sub ? 24 : 26, '#2e2118', 'center');
    if (sub) text(ctx, sub, x + w / 2, y + h - 12, 14, '#7a5a3a', 'center');
    return { x, y, w, h, label };
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(46, 33, 24, 0.92)';
    rr(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 3;
    rr(ctx, x, y, w, h, 18);
    ctx.stroke();
  }

  // ---- screens ----
  function drawTitle(state, ui) {
    drawSky(state);
    drawFarLayer(state);
    drawMidLayer(state);
    drawGround(state);
    // Pip waiting by the fence, the farmer peeking in from the left.
    // Pip stands in the open between the two barns, not behind one.
    ctx.save();
    ctx.translate(80, 0);
    drawTurkey(state, { ducking: false, noBlink: true });
    ctx.restore();
    const fx = 60;
    ctx.save();
    ctx.translate(fx, GROUND_Y);
    ellipse(ctx, 0, -146, 20, 19, '#e8b98a');
    ctx.fillStyle = PALETTE.farmerHat;
    ellipse(ctx, 0, -160, 34, 8, PALETTE.farmerHat);
    ctx.fillRect(-16, -182, 32, 24);
    ctx.restore();
    ctx.fillStyle = 'rgba(46, 33, 24, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'GOBBLE RUN', 640, 150, 92, '#ffd94a', 'center', 'bold', 'Georgia, serif');
    text(ctx, 'Escape from Thanksgiving', 640, 196, 30, '#fff6e0', 'center', 'normal', 'Georgia, serif');
    text(ctx, 'Pip the turkey is on the menu. The farmer is coming. Run!', 640, 232, 20, '#ffe9b0', 'center');
    const hover = ui.hover || { x: -1, y: -1 };
    const inBtn = (b) => hover.x >= b.x && hover.x <= b.x + b.w && hover.y >= b.y && hover.y <= b.y + b.h;
    const buttons = [];
    const b1 = button(440, 280, 400, 64, 'START CAMPAIGN', '6 zones · barnyard to kitchen', false, false);
    const b2 = button(440, 360, 400, 64, 'ENDLESS RUN', 'How far can Pip go?', false, false);
    const b3 = button(440, 440, 400, 56, 'HOW TO PLAY', '', false, false);
    buttons.push({ ...b1, id: 'campaign', hover: inBtn(b1) }, { ...b2, id: 'endless', hover: inBtn(b2) }, { ...b3, id: 'howto', hover: inBtn(b3) });
    // Re-draw hovered buttons highlighted.
    for (const b of buttons) {
      if (b.hover) {
        ctx.fillStyle = 'rgba(255, 217, 74, 0.35)';
        rr(ctx, b.x, b.y, b.w, b.h, 14);
        ctx.fill();
      }
    }
    text(ctx, `Best score ${ui.best.score}  ·  Best distance ${ui.best.distance} m  ·  Feats ${ui.achCount}/12`, 640, 540, 18, '#fff6e0', 'center');
    text(ctx, '← → move · Space jump · ↓ duck & hide · P pause · M mute', 640, 576, 16, '#ffe9b0', 'center');
    text(ctx, 'An original game by an AI agent for make.fun — no turkeys were harmed.', 640, 690, 14, 'rgba(255,246,224,0.7)', 'center');
    if (ui.showHowTo) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      panel(340, 120, 600, 440);
      text(ctx, 'HOW TO PLAY', 640, 170, 34, '#ffd94a', 'center', 'bold', 'Georgia, serif');
      const lines = [
        'You are Pip, a turkey on the run from Thanksgiving dinner.',
        '',
        '← → / A D — run left and right      Space / ↑ — jump',
        '↓ / S — duck, and hide in the cornfield',
        'Dodge fences, pumpkins, knives, cars and the oven.',
        'Grab corn to spend in the shop between zones.',
        'Wings make you fast, a shield blocks one hit.',
        'If the farmer catches you — or your hearts run out —',
        'it is dinner time. Escape the kitchen to win!',
        '',
        'Click the buttons or press Space to start.',
      ];
      lines.forEach((line, i) => text(ctx, line, 640, 208 + i * 26, 17, '#fff6e0', 'center'));
      const close = button(540, 500, 200, 52, 'GOT IT', '', false, false);
      buttons.push({ ...close, id: 'close-howto', hover: inBtn(close) });
    }
    return { buttons };
  }

  function drawShop(state, ui) {
    drawSky(state);
    drawFarLayer(state);
    drawMidLayer(state);
    drawGround(state);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(90, 80, 1100, 520);
    text(ctx, 'BETWEEN ZONES', 640, 134, 36, '#ffd94a', 'center', 'bold', 'Georgia, serif');
    text(ctx, `${ZONES[(state.zoneIndex - 1 + ZONES.length) % ZONES.length].name} cleared! Spend your corn before the next leg.`, 640, 168, 19, '#fff6e0', 'center');
    ellipse(ctx, 596, 196, 9, 13, PALETTE.corn);
    text(ctx, `Corn: ${state.corn}`, 640, 204, 24, '#ffd94a', 'center');
    const hover = ui.hover || { x: -1, y: -1 };
    const inBtn = (b) => hover.x >= b.x && hover.x <= b.x + b.w && hover.y >= b.y && hover.y <= b.y + b.h;
    const buttons = [];
    UPGRADES.forEach((up, i) => {
      const level = state.upgrades[up.id];
      const maxed = level >= up.maxLevel;
      const cost = maxed ? 0 : upgradeCost(up, level);
      const x = 120 + i * 212;
      const y = 230;
      ctx.fillStyle = maxed ? 'rgba(90, 120, 70, 0.9)' : 'rgba(255, 246, 224, 0.95)';
      rr(ctx, x, y, 192, 220, 14);
      ctx.fill();
      ctx.strokeStyle = '#2e2118';
      ctx.lineWidth = 2;
      rr(ctx, x, y, 192, 220, 14);
      ctx.stroke();
      text(ctx, up.name, x + 96, y + 34, 19, '#2e2118', 'center');
      const words = wrap(up.desc, 22);
      words.forEach((w, wi) => text(ctx, w, x + 96, y + 66 + wi * 20, 14, '#5a4632', 'center'));
      for (let p = 0; p < up.maxLevel; p += 1) {
        star(ctx, x + 66 + p * 30, y + 132, 11, p < level ? PALETTE.gold : 'rgba(0,0,0,0.2)');
      }
      const label = maxed ? 'MAXED' : `BUY · ${cost} corn`;
      const canAfford = !maxed && state.corn >= cost;
      const buy = { x: x + 16, y: y + 158, w: 160, h: 44, label };
      ctx.fillStyle = maxed ? '#8a8a92' : canAfford ? '#ffd94a' : 'rgba(180,170,150,0.9)';
      rr(ctx, buy.x, buy.y, buy.w, buy.h, 10);
      ctx.fill();
      ctx.strokeStyle = '#2e2118';
      ctx.lineWidth = 2;
      rr(ctx, buy.x, buy.y, buy.w, buy.h, 10);
      ctx.stroke();
      text(ctx, label, buy.x + 80, buy.y + 28, 16, '#2e2118', 'center');
      buttons.push({ ...buy, id: `buy:${up.id}`, hover: inBtn(buy), disabled: maxed || !canAfford });
    });
    const cont = button(490, 500, 300, 60, 'NEXT ZONE →', `or press Enter`, false, false);
    buttons.push({ ...cont, id: 'continue', hover: inBtn(cont) });
    text(ctx, 'Keys 1–5 buy · Enter continues', 640, 588, 15, '#ffe9b0', 'center');
    return { buttons };
  }

  function wrap(str, maxChars) {
    const words = str.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      if ((line + ' ' + w).trim().length > maxChars) {
        lines.push(line.trim());
        line = w;
      } else {
        line += ' ' + w;
      }
    }
    if (line.trim()) lines.push(line.trim());
    return lines;
  }

  function drawOver(state, ui) {
    drawSky(state);
    drawFarLayer(state);
    drawMidLayer(state);
    drawGround(state);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const over = state.over;
    const escaped = over.reason === 'escaped';
    panel(340, 90, 600, 480);
    text(ctx, escaped ? 'FREEDOM!' : 'CAUGHT!', 640, 168, 56, escaped ? '#ffd94a' : '#ff8a7a', 'center', 'bold', 'Georgia, serif');
    text(
      ctx,
      escaped ? 'Pip burst out of the kitchen and into the meadow!' : 'Farmer Bramwell serves dinner at six. Pip was the main course.',
      640,
      206,
      18,
      '#fff6e0',
      'center',
    );
    const rows = [
      ['Score', String(over.score)],
      ['Distance', `${over.distanceM} m`],
      ['Corn gathered', String(over.corn)],
      ['Reached', over.zone],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, 420, 252 + i * 34, 19, '#ffe9b0');
      text(ctx, value, 860, 252 + i * 34, 19, '#fff6e0', 'right');
    });
    if (ui.newBest) text(ctx, 'NEW BEST SCORE!', 640, 398, 20, '#ffd94a', 'center');
    if (ui.featsEarned && ui.featsEarned.length) {
      text(ctx, `Feats earned: ${ui.featsEarned.map((f) => f.name).join(' · ')}`, 640, 430, 16, '#ffd94a', 'center');
    }
    const hover = ui.hover || { x: -1, y: -1 };
    const inBtn = (b) => hover.x >= b.x && hover.x <= b.x + b.w && hover.y >= b.y && hover.y <= b.y + b.h;
    const buttons = [];
    const again = button(400, 470, 200, 56, 'PLAY AGAIN', '', false, false);
    const endless = button(620, 470, 200, 56, 'ENDLESS RUN', '', false, false);
    const title = button(510, 536, 200, 48, 'TITLE', '', false, false);
    buttons.push(
      { ...again, id: 'again', hover: inBtn(again) },
      { ...endless, id: 'endless', hover: inBtn(endless) },
      { ...title, id: 'title', hover: inBtn(title) },
    );
    return { buttons };
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED', 640, 330, 64, '#fff6e0', 'center', 'bold', 'Georgia, serif');
    text(ctx, 'Press P or click to keep running', 640, 380, 20, '#ffe9b0', 'center');
    return { buttons: [] };
  }

  function draw(state, screen, ui) {
    fit();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) return drawTitle(state, ui);
    if (screen === SCREEN_SHOP) return drawShop(state, ui);
    if (screen === SCREEN_OVER) return drawOver(state, ui);
    // Play and paused share the world view.
    drawSky(state);
    drawFarLayer(state);
    drawMidLayer(state);
    drawGround(state);
    for (const e of state.entities) {
      if (e.x > -260 && e.x < VIEW.width + 260) drawEntity(state, e);
    }
    drawFarmer(state);
    drawDog(state);
    drawTurkey(state);
    drawParticles(state);
    drawHUD(state, ui);
    drawBanner(ui);
    drawToasts(ui);
    if (screen === SCREEN_PAUSED) return drawPaused();
    return { buttons: [] };
  }

  return { draw };
}
