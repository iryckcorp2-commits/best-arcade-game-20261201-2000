// entities.js: player ship, bullets, void shards, particles and floating score text.
(function () {
  'use strict';

  // Seeded RNG (mulberry32) so ?shot= hooks are reproducible.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function dist2(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  }

  // ---- Player ship ----
  function makePlayer(x, y) {
    return {
      x: x, y: y, vx: 0, vy: 0, r: 14, angle: -Math.PI / 2,
      speed: 340, fireCd: 0, invuln: 0, alive: true, thrust: 0
    };
  }

  function updatePlayer(p, dt, input, W, H) {
    var mv = input.moveVector();
    p.vx += mv.x * 2600 * dt;
    p.vy += mv.y * 2600 * dt;
    p.vx *= Math.pow(0.12, dt);
    p.vy *= Math.pow(0.12, dt);
    var sp = Math.hypot(p.vx, p.vy);
    if (sp > p.speed) { p.vx *= p.speed / sp; p.vy *= p.speed / sp; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(20, Math.min(W - 20, p.x));
    p.y = Math.max(20, Math.min(H - 20, p.y));
    p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
    p.thrust = Math.min(1, sp / p.speed);
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.invuln > 0) p.invuln -= dt;
  }

  function drawPlayer(ctx, p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    // engine flame
    if (p.thrust > 0.1) {
      var fl = 12 + p.thrust * 14 + Math.sin(time * 40) * 4;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.moveTo(-12, -5); ctx.lineTo(-12 - fl, 0); ctx.lineTo(-12, 5);
      ctx.closePath(); ctx.fill();
    }
    // hull: neon dart
    ctx.fillStyle = '#19f0ff';
    ctx.strokeStyle = '#b8fbff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff2e88';
    ctx.beginPath(); ctx.arc(2, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // ---- Bullets ----
  function makeBullet(x, y, angle, friendly) {
    return {
      x: x, y: y, vx: Math.cos(angle) * (friendly ? 620 : 240),
      vy: Math.sin(angle) * (friendly ? 620 : 240),
      r: friendly ? 4 : 6, friendly: friendly, life: friendly ? 1.1 : 4.5,
      grazed: false
    };
  }

  function updateBullet(b, dt) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }

  function drawBullet(ctx, b) {
    ctx.save();
    if (b.friendly) {
      ctx.fillStyle = '#7df9ff';
      ctx.shadowColor = '#19f0ff';
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ff4d6d';
      ctx.shadowColor = '#ff2e88';
      ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd6e0';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---- Void shards (enemies) ----
  // kind: 'dart' chases the player, 'spinner' drifts to the core and shoots,
  // 'splitter' breaks into two darts when killed, 'orb' slow tank worth more.
  var KIND = {
    dart:     { r: 14, hp: 1, speed: 95,  score: 100, color: '#ff5d8f', glow: '#ff2e88' },
    spinner:  { r: 16, hp: 2, speed: 62,  score: 150, color: '#ffb347', glow: '#ff8c00' },
    splitter: { r: 20, hp: 2, speed: 70,  score: 200, color: '#b967ff', glow: '#8a2be2' },
    orb:      { r: 26, hp: 5, speed: 42,  score: 400, color: '#4dff88', glow: '#00e676' }
  };

  function makeEnemy(kind, x, y, rng) {
    var k = KIND[kind];
    var a = rng() * Math.PI * 2;
    return {
      kind: kind, x: x, y: y, r: k.r, hp: k.hp, maxHp: k.hp,
      speed: k.speed * (0.85 + rng() * 0.3), score: k.score,
      color: k.color, glow: k.glow,
      spin: (rng() - 0.5) * 3, rot: rng() * Math.PI * 2,
      wobble: rng() * Math.PI * 2, wobbleSpeed: 1.5 + rng() * 2,
      fireCd: 1.2 + rng() * 1.5, vx: Math.cos(a) * 20, vy: Math.sin(a) * 20,
      flash: 0
    };
  }

  function updateEnemy(e, dt, player, core, time) {
    e.rot += e.spin * dt;
    e.wobble += e.wobbleSpeed * dt;
    if (e.flash > 0) e.flash -= dt;
    var tx, ty;
    if (e.kind === 'spinner' || e.kind === 'orb') { tx = core.x; ty = core.y; }
    else { tx = player.x; ty = player.y; }
    var dx = tx - e.x, dy = ty - e.y;
    var d = Math.hypot(dx, dy) || 1;
    var wob = Math.sin(e.wobble) * 0.35;
    var px = -dy / d, py = dx / d;
    e.vx += ((dx / d + px * wob) * e.speed - e.vx) * Math.min(1, dt * 1.6);
    e.vy += ((dy / d + py * wob) * e.speed - e.vy) * Math.min(1, dt * 1.6);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.fireCd > 0) e.fireCd -= dt;
  }

  function drawEnemy(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.rot);
    ctx.shadowColor = e.glow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
    ctx.strokeStyle = e.glow;
    ctx.lineWidth = 2;
    var r = e.r;
    if (e.kind === 'dart') {
      ctx.beginPath();
      ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, -r * 0.8); ctx.lineTo(-r * 0.3, 0); ctx.lineTo(-r * 0.7, r * 0.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (e.kind === 'spinner') {
      for (var i = 0; i < 3; i++) {
        ctx.rotate(Math.PI * 2 / 3);
        ctx.beginPath();
        ctx.moveTo(r, 0); ctx.lineTo(-r * 0.4, -r * 0.45); ctx.lineTo(-r * 0.4, r * 0.45);
        ctx.closePath(); ctx.fill();
      }
      ctx.rotate(-e.rot);
      ctx.fillStyle = '#1a0b2e';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.beginPath();
      for (var s = 0; s < 6; s++) {
        var ang = s * Math.PI / 3;
        var rr = (s % 2 === 0) ? r : r * 0.55;
        ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else { // orb
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (e.maxHp > 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2, 3);
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - e.r, e.y - e.r - 10, e.r * 2 * (e.hp / e.maxHp), 3);
    }
  }

  // ---- Particles and floating text ----
  function makeParticles(list, x, y, color, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = speed * (0.3 + Math.random() * 0.7);
      list.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.4 + Math.random() * 0.4, maxLife: 0.8, color: color,
        size: 2 + Math.random() * 3
      });
    }
  }

  function updateParticles(list, dt) {
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.2, dt); p.vy *= Math.pow(0.2, dt);
      p.life -= dt;
      if (p.life <= 0) list.splice(i, 1);
    }
  }

  function drawParticles(ctx, list) {
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function makeFloatText(list, x, y, text, color, big) {
    list.push({ x: x, y: y, text: text, color: color, life: 1.0, big: !!big });
  }

  function updateFloatTexts(list, dt) {
    for (var i = list.length - 1; i >= 0; i--) {
      var t = list[i];
      t.y -= 42 * dt;
      t.life -= dt;
      if (t.life <= 0) list.splice(i, 1);
    }
  }

  function drawFloatTexts(ctx, list) {
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      ctx.globalAlpha = Math.min(1, t.life * 1.6);
      ctx.font = (t.big ? 'bold 20px' : 'bold 14px') + ' monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  window.VoidEntities = {
    mulberry32: mulberry32,
    dist2: dist2,
    KIND: KIND,
    makePlayer: makePlayer,
    updatePlayer: updatePlayer,
    drawPlayer: drawPlayer,
    makeBullet: makeBullet,
    updateBullet: updateBullet,
    drawBullet: drawBullet,
    makeEnemy: makeEnemy,
    updateEnemy: updateEnemy,
    drawEnemy: drawEnemy,
    makeParticles: makeParticles,
    updateParticles: updateParticles,
    drawParticles: drawParticles,
    makeFloatText: makeFloatText,
    updateFloatTexts: updateFloatTexts,
    drawFloatTexts: drawFloatTexts
  };
})();
