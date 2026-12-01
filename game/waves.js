// waves.js: wave composition and edge spawning for VOID RING.
// Each wave is bigger and faster than the last; new enemy kinds join over time.
(function () {
  'use strict';

  function waveSize(wave) {
    return 5 + wave * 3;
  }

  function waveKinds(wave) {
    // kinds unlocked as waves climb
    var kinds = ['dart'];
    if (wave >= 2) kinds.push('splitter');
    if (wave >= 3) kinds.push('spinner');
    if (wave >= 4) kinds.push('orb');
    return kinds;
  }

  function pickKind(wave, rng) {
    var kinds = waveKinds(wave);
    var roll = rng();
    if (wave >= 4 && roll < 0.10) return 'orb';
    if (wave >= 3 && roll < 0.32) return 'spinner';
    if (wave >= 2 && roll < 0.55) return 'splitter';
    return 'dart';
  }

  function edgePoint(W, H, rng) {
    var side = Math.floor(rng() * 4);
    var m = 30;
    if (side === 0) return { x: m + rng() * (W - 2 * m), y: m };
    if (side === 1) return { x: m + rng() * (W - 2 * m), y: H - m };
    if (side === 2) return { x: m, y: m + rng() * (H - 2 * m) };
    return { x: W - m, y: m + rng() * (H - 2 * m) };
  }

  // Build the spawn queue for a wave: an array of {kind, delay} entries.
  function buildWave(wave, rng, W, H) {
    var total = waveSize(wave);
    var queue = [];
    var gap = Math.max(0.25, 1.15 - wave * 0.09);
    for (var i = 0; i < total; i++) {
      var pt = edgePoint(W, H, rng);
      queue.push({ kind: pickKind(wave, rng), x: pt.x, y: pt.y, delay: i * gap });
    }
    return queue;
  }

  function spawnSpeed(wave) {
    return 1 + (wave - 1) * 0.07;
  }

  window.VoidWaves = {
    waveSize: waveSize,
    waveKinds: waveKinds,
    buildWave: buildWave,
    spawnSpeed: spawnSpeed
  };
})();
