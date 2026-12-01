// audio.js: synthesized WebAudio sound effects for VOID RING. No audio files.
(function () {
  'use strict';
  var ctx = null;
  var muted = false;
  var master = null;

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freqStart, freqEnd, dur, type, vol, delay) {
    if (muted) return;
    var ac = ensureCtx();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, delay) {
    if (muted) return;
    var ac = ensureCtx();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(ac.sampleRate * dur));
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    src.buffer = buf;
    var filt = ac.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = filterFreq || 1200;
    var g = ac.createGain();
    g.gain.setValueAtTime(vol || 0.25, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t0);
  }

  window.VoidAudio = {
    unlock: ensureCtx,
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    shoot: function () { tone(880, 220, 0.09, 'square', 0.12); },
    kill: function () { noise(0.18, 0.3, 2400); tone(320, 60, 0.18, 'sawtooth', 0.18); },
    graze: function () { tone(1400, 1800, 0.06, 'sine', 0.12); },
    hurt: function () { noise(0.3, 0.4, 900); tone(200, 40, 0.35, 'sawtooth', 0.3); },
    coreHit: function () { tone(120, 30, 0.5, 'sawtooth', 0.35); noise(0.4, 0.3, 500); },
    wave: function () { tone(440, 660, 0.12, 'sine', 0.2); tone(660, 880, 0.12, 'sine', 0.2, 0.12); },
    gameOver: function () {
      tone(392, 392, 0.18, 'triangle', 0.25);
      tone(311, 311, 0.18, 'triangle', 0.25, 0.18);
      tone(233, 110, 0.5, 'triangle', 0.28, 0.36);
    },
    start: function () { tone(262, 523, 0.15, 'triangle', 0.22); tone(523, 784, 0.2, 'triangle', 0.22, 0.14); },
    comboUp: function () { tone(1000, 1500, 0.08, 'sine', 0.15); }
  };
})();
