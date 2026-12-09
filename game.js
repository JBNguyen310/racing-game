(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const startScreen = document.getElementById('start-screen');
  const overScreen = document.getElementById('gameover-screen');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const newRecordEl = document.getElementById('new-record');

  // Logical world width is fixed; height follows the screen's aspect ratio.
  const W = 400;
  let H = 700;
  let scale = 1;

  const ROAD_MARGIN = 30;
  const LANES = 4;
  const CAR_W = 50;
  const CAR_H = 90;
  const PLAYER_SPEED = 380; // px per second
  const ENEMY_COLORS = ['#e74c3c', '#3498db', '#9b59b6', '#2ecc71', '#e67e22', '#ecf0f1'];
  const BEST_KEY = 'racing2d.best';

  let best = Number(localStorage.getItem(BEST_KEY)) || 0;
  bestEl.textContent = best;

  const state = {
    running: false,
    player: { x: 0, y: 0 },
    enemies: [],
    score: 0,
    speed: 0,        // enemy fall speed, px/s
    spawnTimer: 0,
    spawnInterval: 0,
    roadOffset: 0,
    elapsed: 0,
  };

  const input = { left: false, right: false, touchDir: 0 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    scale = canvas.width / W;
    H = canvas.height / scale;
    state.player.y = H - CAR_H - 20;
    state.player.x = clampX(state.player.x || (W - CAR_W) / 2);
    if (!state.running) draw();
  }

  function clampX(x) {
    return Math.max(ROAD_MARGIN + 4, Math.min(W - ROAD_MARGIN - CAR_W - 4, x));
  }

  function laneX(lane) {
    const laneW = (W - ROAD_MARGIN * 2) / LANES;
    return ROAD_MARGIN + lane * laneW + (laneW - CAR_W) / 2;
  }

  function reset() {
    state.player.x = (W - CAR_W) / 2;
    state.player.y = H - CAR_H - 20;
    state.enemies = [];
    state.score = 0;
    state.speed = 220;
    state.spawnTimer = 0;
    state.spawnInterval = 1.1;
    state.elapsed = 0;
    scoreEl.textContent = '0';
  }

  function spawnEnemy() {
    // Pick a random lane not occupied near the top so the player always has a gap.
    const free = [];
    for (let i = 0; i < LANES; i++) {
      const blocked = state.enemies.some(e => e.lane === i && e.y < CAR_H * 1.5);
      if (!blocked) free.push(i);
    }
    if (free.length <= 1) return;
    const lane = free[Math.floor(Math.random() * free.length)];
    state.enemies.push({
      lane,
      x: laneX(lane),
      y: -CAR_H,
      color: ENEMY_COLORS[Math.floor(Math.random() * ENEMY_COLORS.length)],
    });
  }

  function update(dt) {
    state.elapsed += dt;
    // Difficulty ramps up over time.
    state.speed = Math.min(220 + state.elapsed * 12, 750);
    state.spawnInterval = Math.max(1.1 - state.elapsed * 0.012, 0.35);

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0) + input.touchDir;
    const d = Math.max(-1, Math.min(1, dir));
    state.player.x = clampX(state.player.x + d * PLAYER_SPEED * dt);

    state.roadOffset = (state.roadOffset + state.speed * dt) % 60;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.spawnTimer = state.spawnInterval * (0.7 + Math.random() * 0.6);
    }

    for (const e of state.enemies) e.y += state.speed * dt;

    const before = state.enemies.length;
    state.enemies = state.enemies.filter(e => e.y < H + 10);
    const passed = before - state.enemies.length;
    if (passed) {
      state.score += passed;
      scoreEl.textContent = state.score;
    }

    // Collision (slightly forgiving hitbox).
    const p = state.player;
    const pad = 6;
    for (const e of state.enemies) {
      if (p.x + pad < e.x + CAR_W - pad && p.x + CAR_W - pad > e.x + pad &&
          p.y + pad < e.y + CAR_H - pad && p.y + CAR_H - pad > e.y + pad) {
        gameOver();
        return;
      }
    }
  }

  function drawRoad() {
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#3a3f4b';
    ctx.fillRect(ROAD_MARGIN, 0, W - ROAD_MARGIN * 2, H);

    // Curbs
    for (let y = -60 + state.roadOffset; y < H; y += 60) {
      ctx.fillStyle = '#e53935';
      ctx.fillRect(ROAD_MARGIN - 8, y, 8, 30);
      ctx.fillRect(W - ROAD_MARGIN, y, 8, 30);
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(ROAD_MARGIN - 8, y + 30, 8, 30);
      ctx.fillRect(W - ROAD_MARGIN, y + 30, 8, 30);
    }

    // Lane markings
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    const laneW = (W - ROAD_MARGIN * 2) / LANES;
    for (let i = 1; i < LANES; i++) {
      const x = ROAD_MARGIN + i * laneW - 2;
      for (let y = -60 + state.roadOffset; y < H; y += 60) {
        ctx.fillRect(x, y, 4, 32);
      }
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCar(x, y, color, isPlayer) {
    // Wheels
    ctx.fillStyle = '#111';
    ctx.fillRect(x - 4, y + 12, 6, 20);
    ctx.fillRect(x + CAR_W - 2, y + 12, 6, 20);
    ctx.fillRect(x - 4, y + CAR_H - 32, 6, 20);
    ctx.fillRect(x + CAR_W - 2, y + CAR_H - 32, 6, 20);

    // Body
    ctx.fillStyle = color;
    roundRect(x, y, CAR_W, CAR_H, 10);
    ctx.fill();

    // Windshields (player faces up, enemies face down)
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    const front = isPlayer ? y + 18 : y + CAR_H - 34;
    const back = isPlayer ? y + CAR_H - 26 : y + 12;
    roundRect(x + 7, front, CAR_W - 14, 16, 4);
    ctx.fill();
    roundRect(x + 9, back, CAR_W - 18, 12, 3);
    ctx.fill();

    // Lights
    if (isPlayer) {
      ctx.fillStyle = '#fff59d';
      ctx.fillRect(x + 6, y + 2, 10, 5);
      ctx.fillRect(x + CAR_W - 16, y + 2, 10, 5);
    } else {
      ctx.fillStyle = '#ff5252';
      ctx.fillRect(x + 6, y + 2, 10, 4);
      ctx.fillRect(x + CAR_W - 16, y + 2, 10, 4);
    }
  }

  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawRoad();
    for (const e of state.enemies) drawCar(e.x, e.y, e.color, false);
    drawCar(state.player.x, state.player.y, '#ffcc00', true);
  }

  let last = 0;
  function loop(t) {
    if (!state.running) return;
    const dt = Math.min((t - last) / 1000, 0.05);
    last = t;
    update(dt);
    draw();
    if (state.running) requestAnimationFrame(loop);
  }

  function start() {
    reset();
    startScreen.classList.add('hidden');
    overScreen.classList.add('hidden');
    state.running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function gameOver() {
    state.running = false;
    draw();
    const isRecord = state.score > best;
    if (isRecord) {
      best = state.score;
      localStorage.setItem(BEST_KEY, String(best));
      bestEl.textContent = best;
    }
    finalScoreEl.textContent = state.score;
    finalBestEl.textContent = best;
    newRecordEl.classList.toggle('hidden', !isRecord);
    overScreen.classList.remove('hidden');
  }

  // Keyboard
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { input.left = true; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { input.right = true; e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && !state.running) { e.preventDefault(); start(); }
  });
  window.addEventListener('keyup', e => {
    if (e.key === 'ArrowLeft') input.left = false;
    else if (e.key === 'ArrowRight') input.right = false;
  });
  window.addEventListener('blur', () => { input.left = input.right = false; input.touchDir = 0; });

  // Touch / pointer: hold on left or right half of the screen.
  function updateTouch(e) {
    let dir = 0;
    const touches = e.touches || [];
    const mid = window.innerWidth / 2;
    for (const t of touches) dir += t.clientX < mid ? -1 : 1;
    input.touchDir = Math.max(-1, Math.min(1, dir));
  }
  canvas.addEventListener('touchstart', e => { e.preventDefault(); updateTouch(e); }, { passive: false });
  canvas.addEventListener('touchmove', e => { e.preventDefault(); updateTouch(e); }, { passive: false });
  canvas.addEventListener('touchend', updateTouch);
  canvas.addEventListener('touchcancel', updateTouch);

  // Mouse fallback (desktop click-and-hold)
  canvas.addEventListener('mousedown', e => {
    const rect = canvas.getBoundingClientRect();
    input.touchDir = e.clientX < rect.left + rect.width / 2 ? -1 : 1;
  });
  window.addEventListener('mouseup', () => { input.touchDir = 0; });

  document.getElementById('start-btn').addEventListener('click', start);
  document.getElementById('restart-btn').addEventListener('click', start);

  window.addEventListener('resize', resize);
  resize();

  // PWA service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js').catch(err => console.warn('SW registration failed', err));
    });
  }
})();
