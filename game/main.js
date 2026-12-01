// main.js: VOID RING game loop, states, HUD, collisions and screenshot hooks.
(function () {
  'use strict';

  var W = 960, H = 640;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  VoidInput.bindCanvas(canvas);

  var params = new URLSearchParams(window.location.search);
  var seed = parseInt(params.get('seed') || '0', 10) || ((Math.random() * 1e9) | 0);
  var rng = VoidEntities.mulberry32(seed);
  var shot = params.get('shot') || '';

  // ---- state ----
  var state = 'title'; // title | playing | paused | over
  var score = 0, hiScore = 0, wave = 1, lives = 3, coreHp = 3;
  var combo = 1, comboTimer = 0, comboKills = 0;
  var kills = 0, grazes = 0, time = 0, playTime = 0;
  var shake = 0, banner = '', bannerT = 0, overCause = '';
  var player = VoidEntities.makePlayer(W / 2, H - 140);
  var bullets = [], ebullets = [], enemies = [], particles = [], floats = [];
  var spawnQueue = [], spawnT = 0;
  var core = { x: W / 2, y: H / 2, r: 26 };
  var stars = [];
  for (var si = 0; si < 110; si++) {
    stars.push({ x: rng() * W, y: rng() * H, s: 0.5 + rng() * 1.8, tw: rng() * Math.PI * 2 });
  }

  function resetGame() {
    score = 0; wave = 1; lives = 3; coreHp = 3;
    combo = 1; comboTimer = 0; comboKills = 0;
    kills = 0; grazes = 0; playTime = 0;
    bullets = []; ebullets = []; enemies = []; particles = []; floats = [];
    player = VoidEntities.makePlayer(W / 2, H - 140);
    player.invuln = 1.5;
    startWave(1);
  }

  function startWave(n) {
    wave = n;
    spawnQueue = VoidWaves.buildWave(n, rng, W, H);
    spawnT = 0;
    banner = 'WAVE ' + n;
    bannerT = 2.2;
    VoidAudio.wave();
  }

  function addScore(base, x, y, label) {
    var pts = base * combo;
    score += pts;
    VoidEntities.makeFloatText(floats, x, y, (label || '') + '+' + pts, '#7df9ff', combo >= 4);
    return pts;
  }

  function bumpCombo() {
    comboKills++;
    comboTimer = 2.5;
    var next = 1 + Math.floor(comboKills / 4);
    if (next > combo && next <= 8) {
      combo = next;
      VoidAudio.comboUp();
      VoidEntities.makeFloatText(floats, player.x, player.y - 30, 'COMBO x' + combo, '#ffd23c', true);
    }
  }

  function firePlayer() {
    if (player.fireCd > 0) return;
    player.fireCd = 0.16;
    var angle;
    if (VoidInput.isDown(' ')) {
      // keyboard fire: aim at the nearest enemy
      var best = null, bd = Infinity;
      for (var i = 0; i < enemies.length; i++) {
        var d = VoidEntities.dist2(player.x, player.y, enemies[i].x, enemies[i].y);
        if (d < bd) { bd = d; best = enemies[i]; }
      }
      angle = best ? Math.atan2(best.y - player.y, best.x - player.x) : player.angle;
    } else {
      angle = player.angle;
    }
    var bx = player.x + Math.cos(angle) * 20;
    var by = player.y + Math.sin(angle) * 20;
    bullets.push(VoidEntities.makeBullet(bx, by, angle, true));
    VoidAudio.shoot();
  }

  function killEnemy(e, idx) {
    enemies.splice(idx, 1);
    kills++;
    VoidEntities.makeParticles(particles, e.x, e.y, e.color, e.kind === 'orb' ? 26 : 14, 260);
    VoidEntities.makeParticles(particles, e.x, e.y, '#ffffff', 6, 160);
    addScore(e.score, e.x, e.y, '');
    bumpCombo();
    VoidAudio.kill();
    if (e.kind === 'splitter') {
      for (var i = 0; i < 2; i++) {
        var d = VoidEntities.makeEnemy('dart', e.x + (i ? 14 : -14), e.y, rng);
        d.speed *= 1.25;
        enemies.push(d);
      }
    }
  }

  function damageCore(e, idx) {
    enemies.splice(idx, 1);
    coreHp--;
    shake = 14;
    VoidEntities.makeParticles(particles, core.x, core.y, '#ff2e88', 22, 300);
    VoidEntities.makeFloatText(floats, core.x, core.y - 44, 'CORE HIT', '#ff4d6d', true);
    VoidAudio.coreHit();
    if (coreHp <= 0) gameOver('THE CORE WAS BREACHED');
  }

  function damagePlayer() {
    if (player.invuln > 0) return;
    lives--;
    shake = 18;
    VoidEntities.makeParticles(particles, player.x, player.y, '#19f0ff', 30, 320);
    VoidEntities.makeParticles(particles, player.x, player.y, '#ff2e88', 16, 220);
    VoidAudio.hurt();
    if (lives <= 0) {
      player.alive = false;
      gameOver('YOUR SHIP WAS DESTROYED');
    } else {
      player.x = W / 2; player.y = H - 140;
      player.vx = 0; player.vy = 0;
      player.invuln = 2.5;
      VoidEntities.makeFloatText(floats, player.x, player.y - 30, 'SHIP LOST', '#ff4d6d', true);
    }
  }

  function gameOver(cause) {
    state = 'over';
    overCause = cause;
    hiScore = Math.max(hiScore, score);
    VoidAudio.gameOver();
  }

  // ---- update ----
  function update(dt) {
    time += dt;
    if (state === 'playing') {
      playTime += dt;
      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) { combo = 1; comboKills = 0; }
      }
      if (bannerT > 0) bannerT -= dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 40);

      VoidEntities.updatePlayer(player, dt, VoidInput, W, H);
      if (VoidInput.mouse.down || VoidInput.isDown(' ')) firePlayer();

      // spawn queue
      spawnT += dt;
      while (spawnQueue.length > 0 && spawnQueue[0].delay <= spawnT) {
        var s = spawnQueue.shift();
        var e = VoidEntities.makeEnemy(s.kind, s.x, s.y, rng);
        e.speed *= VoidWaves.spawnSpeed(wave);
        enemies.push(e);
      }

      // enemies
      for (var i = enemies.length - 1; i >= 0; i--) {
        var en = enemies[i];
        VoidEntities.updateEnemy(en, dt, player, core, time);
        if (en.kind === 'spinner' && en.fireCd <= 0 && enemies.length > 0) {
          en.fireCd = 2.2 + rng() * 1.2;
          var a = Math.atan2(player.y - en.y, player.x - en.x);
          ebullets.push(VoidEntities.makeBullet(en.x, en.y, a, false));
        }
        // reached the core?
        if (VoidEntities.dist2(en.x, en.y, core.x, core.y) < (core.r + en.r) * (core.r + en.r)) {
          damageCore(en, i);
          if (state !== 'playing') return;
          continue;
        }
        // hit the player?
        if (player.alive && player.invuln <= 0 &&
            VoidEntities.dist2(en.x, en.y, player.x, player.y) < (en.r + player.r - 4) * (en.r + player.r - 4)) {
          killEnemy(en, i);
          damagePlayer();
          if (state !== 'playing') return;
          continue;
        }
      }

      // player bullets
      for (var bi = bullets.length - 1; bi >= 0; bi--) {
        var b = bullets[bi];
        VoidEntities.updateBullet(b, dt);
        if (b.life <= 0 || b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20) {
          bullets.splice(bi, 1);
          continue;
        }
        for (var ei = enemies.length - 1; ei >= 0; ei--) {
          var en2 = enemies[ei];
          if (VoidEntities.dist2(b.x, b.y, en2.x, en2.y) < (en2.r + b.r) * (en2.r + b.r)) {
            bullets.splice(bi, 1);
            en2.hp--;
            en2.flash = 0.08;
            if (en2.hp <= 0) killEnemy(en2, ei);
            break;
          }
        }
      }

      // enemy bullets
      for (var eb = ebullets.length - 1; eb >= 0; eb--) {
        var eb2 = ebullets[eb];
        VoidEntities.updateBullet(eb2, dt);
        if (eb2.life <= 0 || eb2.x < -20 || eb2.x > W + 20 || eb2.y < -20 || eb2.y > H + 20) {
          ebullets.splice(eb, 1);
          continue;
        }
        var d2 = VoidEntities.dist2(eb2.x, eb2.y, player.x, player.y);
        var hitR = eb2.r + player.r - 2;
        if (player.alive && d2 < hitR * hitR) {
          ebullets.splice(eb, 1);
          damagePlayer();
          if (state !== 'playing') return;
          continue;
        }
        // graze: close call pays a bonus
        if (player.alive && !eb2.grazed && d2 < 26 * 26) {
          eb2.grazed = true;
          grazes++;
          score += 25;
          VoidEntities.makeFloatText(floats, player.x, player.y - 26, 'GRAZE +25', '#ffd23c', false);
          VoidAudio.graze();
        }
      }

      // wave clear
      if (spawnQueue.length === 0 && enemies.length === 0) {
        var bonus = 250 * wave;
        score += bonus;
        VoidEntities.makeFloatText(floats, W / 2, H / 2 - 90, 'WAVE CLEAR +' + bonus, '#4dff88', true);
        startWave(wave + 1);
      }
    }

    VoidEntities.updateParticles(particles, dt);
    VoidEntities.updateFloatTexts(floats, dt);
  }

  // ---- draw ----
  function drawBackground() {
    var g = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 620);
    g.addColorStop(0, '#0d0d2b');
    g.addColorStop(0.6, '#070718');
    g.addColorStop(1, '#04040f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // stars
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.7 + s.tw));
      ctx.fillStyle = '#cdd6ff';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    // arena ring
    ctx.strokeStyle = 'rgba(25,240,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 288, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(25,240,255,0.07)';
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 200, 0, Math.PI * 2); ctx.stroke();
  }

  function drawCore() {
    var pulse = 1 + Math.sin(time * 3) * 0.08;
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = coreHp > 1 ? '#19f0ff' : '#ff2e88';
    ctx.shadowBlur = 26;
    ctx.fillStyle = coreHp > 1 ? '#0e5f6e' : '#6e0e2a';
    ctx.beginPath(); ctx.arc(0, 0, core.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7df9ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, core.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#b8fbff';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // core HP pips under the core
    for (var i = 0; i < 3; i++) {
      ctx.fillStyle = i < coreHp ? '#19f0ff' : 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.arc(core.x - 22 + i * 22, core.y + core.r + 16, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#5a8a99';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CORE', core.x, core.y + core.r + 34);
  }

  function drawHud() {
    // score, top center
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(score).padStart(6, '0'), W / 2, 36);
    ctx.fillStyle = '#5a5a8a';
    ctx.font = '11px monospace';
    ctx.fillText('SCORE', W / 2, 52);
    if (combo > 1) {
      ctx.fillStyle = '#ffd23c';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('COMBO x' + combo, W / 2, 74);
      ctx.fillStyle = 'rgba(255,210,60,0.35)';
      ctx.fillRect(W / 2 - 40, 80, 80 * Math.max(0, comboTimer / 2.5), 3);
    }
    // lives, top left
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5a5a8a';
    ctx.font = '11px monospace';
    ctx.fillText('SHIPS', 16, 20);
    for (var i = 0; i < lives; i++) {
      ctx.save();
      ctx.translate(26 + i * 30, 40);
      ctx.fillStyle = '#19f0ff';
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#5a5a8a';
    ctx.fillText('HI ' + String(hiScore).padStart(6, '0'), 16, 66);
    // wave, top right
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('WAVE ' + wave, W - 16, 34);
    ctx.fillStyle = '#5a5a8a';
    ctx.font = '11px monospace';
    ctx.fillText('KILLS ' + kills + '  GRAZE ' + grazes, W - 16, 52);
    ctx.fillText(VoidAudio.isMuted() ? 'MUTED (M)' : 'M mute', W - 16, 68);
  }

  function drawTitle() {
    ctx.textAlign = 'center';
    var bob = Math.sin(time * 1.6) * 6;
    ctx.fillStyle = '#19f0ff';
    ctx.shadowColor = '#19f0ff';
    ctx.shadowBlur = 30;
    ctx.font = 'bold 72px monospace';
    ctx.fillText('VOID RING', W / 2, 190 + bob);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff2e88';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('NEON ARENA DEFENDER', W / 2, 228 + bob);
    ctx.fillStyle = '#cdd6ff';
    ctx.font = '15px monospace';
    ctx.fillText('Guard the reactor core. Blast the void shards.', W / 2, 300);
    ctx.fillText('Kills build your COMBO up to x8. Near misses pay GRAZE +25.', W / 2, 324);
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('WASD / ARROWS move - MOUSE aim - CLICK or SPACE fire', W / 2, 380);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    if (Math.floor(time * 2) % 2 === 0) ctx.fillText('PRESS ENTER OR CLICK TO START', W / 2, 440);
    ctx.fillStyle = '#5a5a8a';
    ctx.font = '12px monospace';
    ctx.fillText('P pause - M mute - R restart - 3 ships, 3 core hits, then it is over', W / 2, 480);
    if (hiScore > 0) {
      ctx.fillStyle = '#ffd23c';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('BEST ' + hiScore, W / 2, 512);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,4,15,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.fillStyle = '#cdd6ff';
    ctx.font = '15px monospace';
    ctx.fillText('Press P to resume', W / 2, H / 2 + 30);
  }

  function drawGameOver() {
    ctx.fillStyle = 'rgba(4,4,15,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2e88';
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 24;
    ctx.font = 'bold 56px monospace';
    ctx.fillText('GAME OVER', W / 2, 210);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cdd6ff';
    ctx.font = '16px monospace';
    ctx.fillText(overCause, W / 2, 252);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px monospace';
    ctx.fillText('FINAL SCORE ' + score, W / 2, 330);
    ctx.fillStyle = '#ffd23c';
    ctx.font = '16px monospace';
    ctx.fillText('WAVE ' + wave + '  -  KILLS ' + kills + '  -  GRAZE ' + grazes +
      '  -  BEST ' + hiScore, W / 2, 366);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    if (Math.floor(time * 2) % 2 === 0) ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', W / 2, 430);
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawBackground();
    drawCore();
    for (var i = 0; i < enemies.length; i++) VoidEntities.drawEnemy(ctx, enemies[i], time);
    for (var b = 0; b < bullets.length; b++) VoidEntities.drawBullet(ctx, bullets[b]);
    for (var eb = 0; eb < ebullets.length; eb++) VoidEntities.drawBullet(ctx, ebullets[eb]);
    if (player.alive && state !== 'title') VoidEntities.drawPlayer(ctx, player, time);
    VoidEntities.drawParticles(ctx, particles);
    VoidEntities.drawFloatTexts(ctx, floats);
    ctx.restore();

    if (state === 'title') drawTitle();
    else drawHud();
    if (state === 'playing' && bannerT > 0) {
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, bannerT);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(banner, W / 2, 130);
      ctx.globalAlpha = 1;
    }
    if (state === 'paused') drawPaused();
    if (state === 'over') drawGameOver();
  }

  // ---- screenshot hooks: deterministic staged states for reproducible shots ----
  function applyShot() {
    if (shot === 'start') {
      state = 'title';
      return;
    }
    if (shot === 'play') {
      resetGame();
      state = 'playing';
      score = 1250; wave = 3; combo = 4; comboKills = 12; comboTimer = 2.0;
      kills = 14; grazes = 3; coreHp = 3; lives = 3;
      player.x = 330; player.y = 430;
      player.invuln = 9; // staged shot: no ship loss while the frame settles
      var kinds = ['dart', 'spinner', 'splitter', 'dart', 'orb', 'dart', 'spinner', 'dart'];
      var spots = [[640, 150], [760, 300], [560, 120], [820, 470], [480, 180], [300, 220], [700, 520], [220, 380]];
      for (var i = 0; i < kinds.length; i++) {
        var e = VoidEntities.makeEnemy(kinds[i], spots[i][0], spots[i][1], rng);
        enemies.push(e);
      }
      bullets.push(VoidEntities.makeBullet(360, 420, -0.5, true));
      bullets.push(VoidEntities.makeBullet(400, 400, -0.9, true));
      bullets.push(VoidEntities.makeBullet(380, 410, -0.2, true));
      ebullets.push(VoidEntities.makeBullet(700, 320, 2.6, false));
      ebullets.push(VoidEntities.makeBullet(600, 200, 2.2, false));
      VoidEntities.makeParticles(particles, 560, 200, '#ff5d8f', 12, 220);
      VoidEntities.makeFloatText(floats, 560, 180, '+400', '#7df9ff', true);
      banner = 'WAVE 3';
      bannerT = 2.2;
      return;
    }
    if (shot === 'end') {
      resetGame();
      state = 'over';
      score = 4870; wave = 5; kills = 41; grazes = 9; lives = 0; coreHp = 1;
      overCause = 'YOUR SHIP WAS DESTROYED';
      hiScore = 4870;
      player.alive = false;
      var e2 = VoidEntities.makeEnemy('orb', 640, 220, rng);
      var e3 = VoidEntities.makeEnemy('dart', 300, 300, rng);
      enemies.push(e2, e3);
      VoidEntities.makeParticles(particles, 480, 500, '#19f0ff', 24, 300);
      return;
    }
  }

  // ---- input handling for state changes ----
  function handleKeys() {
    if (VoidInput.wasPressed('m')) VoidAudio.toggleMute();
    if (state === 'title') {
      if (VoidInput.wasPressed('enter') || VoidInput.mouse.clicked) {
        VoidAudio.unlock();
        VoidAudio.start();
        resetGame();
        state = 'playing';
      }
    } else if (state === 'playing') {
      if (VoidInput.wasPressed('p') || VoidInput.wasPressed('escape')) state = 'paused';
      if (VoidInput.wasPressed('r')) { resetGame(); state = 'playing'; }
    } else if (state === 'paused') {
      if (VoidInput.wasPressed('p') || VoidInput.wasPressed('escape') || VoidInput.wasPressed('enter')) state = 'playing';
      if (VoidInput.wasPressed('r')) { resetGame(); state = 'playing'; }
    } else if (state === 'over') {
      if (VoidInput.wasPressed('r') || VoidInput.wasPressed('enter') || VoidInput.mouse.clicked) {
        VoidAudio.start();
        resetGame();
        state = 'playing';
      }
    }
  }

  // ---- main loop ----
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleKeys();
    if (state !== 'paused') update(dt);
    else time += dt;
    draw();
    VoidInput.endFrame();
    requestAnimationFrame(frame);
  }

  applyShot();
  requestAnimationFrame(frame);
})();
