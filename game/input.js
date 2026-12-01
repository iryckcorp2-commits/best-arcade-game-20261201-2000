// input.js: keyboard and mouse state for VOID RING.
(function () {
  'use strict';
  var keys = {};
  var mouse = { x: 480, y: 200, down: false, clicked: false };
  var pressed = {}; // keys pressed this frame (edge-triggered)

  window.addEventListener('keydown', function (e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) >= 0) e.preventDefault();
    if (!keys[e.key.toLowerCase()]) pressed[e.key.toLowerCase()] = true;
    keys[e.key.toLowerCase()] = true;
  });
  window.addEventListener('keyup', function (e) {
    keys[e.key.toLowerCase()] = false;
  });
  window.addEventListener('blur', function () {
    keys = {};
    mouse.down = false;
  });

  function bindCanvas(canvas) {
    canvas.addEventListener('mousemove', function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', function (e) {
      e.preventDefault();
      mouse.down = true;
      mouse.clicked = true;
      VoidAudio.unlock();
    });
    window.addEventListener('mouseup', function () { mouse.down = false; });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  window.VoidInput = {
    bindCanvas: bindCanvas,
    mouse: mouse,
    isDown: function (key) { return !!keys[key.toLowerCase()]; },
    wasPressed: function (key) { return !!pressed[key.toLowerCase()]; },
    endFrame: function () {
      pressed = {};
      mouse.clicked = false;
    },
    moveVector: function () {
      var x = 0, y = 0;
      if (keys['a'] || keys['arrowleft']) x -= 1;
      if (keys['d'] || keys['arrowright']) x += 1;
      if (keys['w'] || keys['arrowup']) y -= 1;
      if (keys['s'] || keys['arrowdown']) y += 1;
      if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
      return { x: x, y: y };
    }
  };
})();
