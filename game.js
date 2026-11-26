(function () {
  'use strict';

  const COLS = 10, ROWS = 20, BLOCK = 30;
  const W = COLS * BLOCK, H = ROWS * BLOCK;

  const PIECES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]]
  };

  const COLORS = {
    I: { fill: '#4dd0e1', glow: '#00e5ff' },
    O: { fill: '#ffd54f', glow: '#ffc107' },
    T: { fill: '#ba68c8', glow: '#e040fb' },
    S: { fill: '#66bb6a', glow: '#4caf50' },
    Z: { fill: '#ef5350', glow: '#f44336' },
    J: { fill: '#42a5f5', glow: '#2196f3' },
    L: { fill: '#ffa726', glow: '#ff9800' }
  };

  const LINE_SCORES = [0, 100, 300, 500, 800];

  const bgCanvas   = document.getElementById('bg');
  const gameCanvas = document.getElementById('game');
  const nextCanvas = document.getElementById('next-canvas');
  const holdCanvas = document.getElementById('hold-canvas');
  const overlay    = document.getElementById('overlay');
  const scoreEl    = document.getElementById('score');
  const levelEl    = document.getElementById('level');
  const linesEl    = document.getElementById('lines');

  function setupHiDPI(canvas, cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width  = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width  = cssW + 'px';
    canvas.style.height = cssH + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  const gameCtx = setupHiDPI(gameCanvas, W, H);
  const nextCtx = setupHiDPI(nextCanvas, 140, 210);
  const holdCtx = setupHiDPI(holdCanvas, 140, 70);

  let bgW = 0, bgH = 0;
  const bgCtx = bgCanvas.getContext('2d');

  function rr(ctx, x, y, w, h, r) {
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  function drawBlock(ctx, x, y, size, color, alpha, glow) {
    if (alpha <= 0) return;
    const r = Math.max(3, size * 0.18);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (glow) {
      ctx.shadowColor = color.glow;
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = color.fill;
    rr(ctx, x + 1, y + 1, size - 2, size - 2, r);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(ctx, x + 3, y + 3, size - 6, size * 0.28, r * 0.7);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    rr(ctx, x + 3, y + size * 0.72, size - 6, size * 0.22, r * 0.7);
    ctx.fill();
    ctx.restore();
  }

  function drawPieceInBox(ctx, type, bx, by, bw, bh, blockSize, alpha) {
    if (!type) return;
    if (alpha === undefined) alpha = 1;
    const matrix = PIECES[type];
    let minR = 99, maxR = -1, minC = 99, maxC = -1;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
        }
      }
    }
    if (maxR < 0) return;
    const w = (maxC - minC + 1) * blockSize;
    const h = (maxR - minR + 1) * blockSize;
    const ox = bx + (bw - w) / 2 - minC * blockSize;
    const oy = by + (bh - h) / 2 - minR * blockSize;
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (matrix[r][c]) {
          drawBlock(ctx, ox + c * blockSize, oy + r * blockSize, blockSize, COLORS[type], alpha);
        }
      }
    }
  }

  let audioCtx = null;
  let soundEnabled = true;

  function initAudio() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) { soundEnabled = false; }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function beep(freq, dur, type, vol) {
    if (!soundEnabled || !audioCtx) return;
    try {
      const osc  = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol || 0.05, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur + 0.02);
    } catch (e) {}
  }

  function updateSoundUI() {
    const label = soundEnabled ? '🔊 Звук вкл' : '🔇 Звук выкл';
    const menuBtn = document.getElementById('sound-toggle');
    const gameBtn = document.getElementById('sound-btn');
    if (menuBtn) menuBtn.textContent = label;
    if (gameBtn) gameBtn.textContent = label;
  }

  let snow = [], stars = [];
  const santa = { x: -350, y: 0, speed: 1.4 };

  function resizeBg() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgW = window.innerWidth;
    bgH = window.innerHeight;
    bgCanvas.width  = Math.round(bgW * dpr);
    bgCanvas.height = Math.round(bgH * dpr);
    bgCanvas.style.width  = bgW + 'px';
    bgCanvas.style.height = bgH + 'px';
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    snow = [];
    const snowCount = Math.min(180, Math.floor(bgW * bgH / 12000));
    for (let i = 0; i < snowCount; i++) {
      snow.push({
        x: Math.random() * bgW,
        y: Math.random() * bgH,
        r: Math.random() * 2.2 + 0.4,
        speed: Math.random() * 0.9 + 0.3,
        phase: Math.random() * Math.PI * 2
      });
    }

    stars = [];
    for (let i = 0; i < 90; i++) {
      stars.push({
        x: Math.random() * bgW,
        y: Math.random() * bgH * 0.65,
        r: Math.random() * 1.3 + 0.3,
        phase: Math.random() * Math.PI * 2
      });
    }

    santa.y = bgH * 0.2;
  }

  function drawReindeer(ctx, x, y, time) {
    const bob = Math.sin(time / 180) * 3;
    const legSwing = Math.sin(time / 120) * 5;
    ctx.save();
    ctx.translate(x, y + bob);

    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 6); ctx.lineTo(-12 + legSwing, 20);
    ctx.moveTo(-4, 8);  ctx.lineTo(-4 - legSwing, 22);
    ctx.moveTo(8, 8);   ctx.lineTo(8 + legSwing, 22);
    ctx.moveTo(14, 6);  ctx.lineTo(14 - legSwing, 20);
    ctx.stroke();

    ctx.fillStyle = '#795548';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(20, -10, 9, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, -17); ctx.lineTo(15, -27); ctx.lineTo(10, -30);
    ctx.moveTo(18, -17); ctx.lineTo(22, -28);
    ctx.stroke();

    ctx.fillStyle = '#ff3b30';
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(28, -8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#795548';
    ctx.beginPath();
    ctx.arc(-19, -2, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSantaScene(ctx, time) {
    const bob = Math.sin(time / 420) * 8;
    const scale = Math.max(0.65, Math.min(1.5, Math.min(bgW, bgH) / 750));

    ctx.save();
    ctx.translate(santa.x, santa.y + bob);
    ctx.scale(scale, scale);

    drawReindeer(ctx, -120, 4, time);
    drawReindeer(ctx, -60, 12, time + 250);

    ctx.strokeStyle = 'rgba(220, 200, 160, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-38, 20);
    ctx.quadraticCurveTo(-80, 28, -118, 14);
    ctx.stroke();

    ctx.fillStyle = '#a01818';
    ctx.beginPath();
    ctx.moveTo(-46, 8);
    ctx.lineTo(-46, 32);
    ctx.quadraticCurveTo(-46, 42, -30, 42);
    ctx.lineTo(36, 42);
    ctx.quadraticCurveTo(56, 40, 54, 24);
    ctx.lineTo(50, 12);
    ctx.lineTo(40, 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffcc33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-48, 44);
    ctx.lineTo(40, 44);
    ctx.quadraticCurveTo(60, 44, 58, 26);
    ctx.stroke();

    ctx.fillStyle = '#2e6b3a';
    ctx.beginPath();
    ctx.arc(28, 22, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f4d28';
    ctx.fillRect(18, 10, 20, 4);

    ctx.fillStyle = '#cc2222';
    ctx.beginPath();
    ctx.ellipse(-8, 8, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(-24, 14, 32, 6);
    ctx.fillStyle = '#ffd700';
    ctx.fillRect(-10, 14, 5, 6);

    ctx.strokeStyle = '#cc2222';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(18, -6);
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(19, -7, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffccb0';
    ctx.beginPath();
    ctx.arc(-8, -18, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath();
    ctx.arc(-8, -11, 12, 0.05, Math.PI - 0.05);
    ctx.fill();

    ctx.fillStyle = '#cc2222';
    ctx.beginPath();
    ctx.moveTo(-21, -26);
    ctx.lineTo(5, -26);
    ctx.quadraticCurveTo(-2, -52, -22, -46);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(-22, -30, 28, 6);

    ctx.beginPath();
    ctx.arc(-22, -46, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function updateSanta(dt) {
    santa.x += santa.speed * dt * 0.06;
    if (santa.x > bgW + 400) {
      santa.x = -400;
      santa.y = bgH * (0.12 + Math.random() * 0.22);
    }
  }

  function drawBackground(time, dt) {
    const ctx = bgCtx;

    const grad = ctx.createLinearGradient(0, 0, 0, bgH);
    grad.addColorStop(0,    '#070d22');
    grad.addColorStop(0.45, '#101d40');
    grad.addColorStop(0.75, '#1a2f55');
    grad.addColorStop(1,    '#243b5e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, bgW, bgH);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      ctx.globalAlpha = 0.25 + Math.sin(time / 900 + s.phase) * 0.35;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const moonX = bgW * 0.82, moonY = bgH * 0.16;
    const moonR = Math.min(bgW, bgH) * 0.055;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 245, 200, 0.8)';
    ctx.shadowBlur = 60;
    ctx.fillStyle = '#fff6d5';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(230, 220, 180, 0.5)';
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.3, moonY - moonR * 0.2, moonR * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonX + moonR * 0.25, moonY + moonR * 0.3, moonR * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    updateSanta(dt);
    drawSantaScene(ctx, time);

    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < snow.length; i++) {
      const s = snow[i];
      s.y += s.speed * dt * 0.06;
      s.x += Math.sin(time / 1800 + s.phase) * 0.4 * dt * 0.06;
      if (s.y > bgH + 5) { s.y = -5; s.x = Math.random() * bgW; }
      if (s.x > bgW + 5) s.x = -5;
      if (s.x < -5) s.x = bgW + 5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let board = [];
  let current = null;
  let nextQueue = [];
  let holdPiece = null;
  let holdUsed = false;
  let score = 0, linesCleared = 0, level = 1, combo = 0;
  let dropCounter = 0, dropInterval = 1000, lastTime = 0;
  let paused = false, gameOver = false, started = false;
  let bag = [];
  let particles = [];
  let popups = [];
  let flashRows = [];
  let scheduledBursts = [];

  function createBoard() {
    return Array.from({ length: ROWS }, function () {
      return Array(COLS).fill(null);
    });
  }

  function nextFromBag() {
    if (bag.length === 0) {
      bag = Object.keys(PIECES);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
      }
    }
    return bag.pop();
  }

  function fillQueue() {
    while (nextQueue.length < 3) nextQueue.push(nextFromBag());
  }

  function createPiece(type) {
    const matrix = PIECES[type].map(function (row) { return row.slice(); });
    return {
      type: type,
      matrix: matrix,
      x: Math.floor((COLS - matrix[0].length) / 2),
      y: 0
    };
  }

  function collide(piece, b) {
    const m = piece.matrix;
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        const by = piece.y + r;
        const bx = piece.x + c;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && b[by][bx]) return true;
      }
    }
    return false;
  }

  function rotateMatrix(m, dir) {
    const N = m.length;
    const res = Array.from({ length: N }, function () { return Array(N).fill(0); });
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!m[r][c]) continue;
        if (dir > 0) res[c][N - 1 - r] = 1;
        else         res[N - 1 - c][r] = 1;
      }
    }
    return res;
  }

  function getGhostY() {
    let y = current.y;
    while (!collide({ matrix: current.matrix, x: current.x, y: y + 1 }, board)) y++;
    return y;
  }

  function spawnPiece() {
    fillQueue();
    current = createPiece(nextQueue.shift());
    fillQueue();
    holdUsed = false;
    if (collide(current, board)) endGame();
  }

  function move(dir) {
    if (!current) return;
    current.x += dir;
    if (collide(current, board)) current.x -= dir;
  }

  function rotate(dir) {
    if (!current) return;
    const rotated = rotateMatrix(current.matrix, dir);
    const kicks = [0, -1, 1, -2, 2];
    for (let i = 0; i < kicks.length; i++) {
      const dx = kicks[i];
      if (!collide({ matrix: rotated, x: current.x + dx, y: current.y }, board)) {
        current.matrix = rotated;
        current.x += dx;
        beep(340, 0.04, 'sine', 0.02);
        return;
      }
    }
  }

  function stepDown() {
    if (!current) return;
    current.y++;
    if (collide(current, board)) {
      current.y--;
      lockPiece();
    }
  }

  function softDrop() {
    if (!current) return;
    current.y++;
    if (collide(current, board)) {
      current.y--;
      lockPiece();
    } else {
      score += 1;
      updateUI();
    }
    dropCounter = 0;
  }

  function hardDrop() {
    if (!current) return;
    let dist = 0;
    while (!collide({ matrix: current.matrix, x: current.x, y: current.y + 1 }, board)) {
      current.y++;
      dist++;
    }
    score += dist * 2;
    beep(120, 0.08, 'square', 0.05);
    lockPiece();
  }

  function doHold() {
    if (!current || holdUsed) return;
    holdUsed = true;
    const type = current.type;
    if (holdPiece) {
      current = createPiece(holdPiece);
    } else {
      fillQueue();
      current = createPiece(nextQueue.shift());
      fillQueue();
    }
    holdPiece = type;
    if (collide(current, board)) endGame();
    beep(500, 0.06, 'sine', 0.03);
    updateUI();
  }

  function clearLines() {
    const cleared = [];
    for (let r = ROWS - 1; r >= 0; r--) {
      let full = true;
      for (let c = 0; c < COLS; c++) {
        if (!board[r][c]) { full = false; break; }
      }
      if (full) cleared.push(r);
    }
    if (cleared.length === 0) return 0;

    cleared.forEach(function (r, idx) {
      flashRows.push({ row: r, life: 1 });
      const burstCount = cleared.length >= 4 ? 3 : 2;
      for (let b = 0; b < burstCount; b++) {
        const x = (0.15 + Math.random() * 0.7) * W;
        const y = r * BLOCK + BLOCK / 2;
        scheduledBursts.push({ x: x, y: y, t: 30 + b * 90 + idx * 40 });
      }
    });

    cleared.sort(function (a, b) { return b - a; }).forEach(function (r) {
      board.splice(r, 1);
      board.unshift(Array(COLS).fill(null));
    });

    return cleared.length;
  }

  function lockPiece() {
    if (!current) return;

    current.matrix.forEach(function (row, r) {
      row.forEach(function (v, c) {
        if (!v) return;
        const by = current.y + r;
        const bx = current.x + c;
        if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) {
          board[by][bx] = { type: current.type };
        }
      });
    });

    const n = clearLines();

    if (n > 0) {
      combo++;
      const base  = LINE_SCORES[n] || 0;
      const bonus = combo > 1 ? (combo - 1) * 30 : 0;
      score += (base + bonus) * level;
      linesCleared += n;

      const newLevel = Math.floor(linesCleared / 10) + 1;
      if (newLevel > level) {
        level = newLevel;
        dropInterval = Math.max(80, 1000 - (level - 1) * 80);
        showPopup('Уровень ' + level, '#4dd0e1');
      }

      const msgs = {
        1: ['Отлично!', 'Хорошо!', 'Так держать!'],
        2: ['Двойной!', 'Здорово!'],
        3: ['Тройной!', 'Великолепно!'],
        4: ['ТЕТРИС!', 'HO-HO-HO!', 'САЛЮТ!']
      };
      const arr = msgs[Math.min(n, 4)];
      let msg = arr[Math.floor(Math.random() * arr.length)];
      if (combo > 1) msg += ' x' + combo;
      showPopup(msg, '#ffd700');

      beep(400 + n * 120, 0.15, 'triangle', 0.06);
      setTimeout(function () { beep(600 + n * 150, 0.2, 'triangle', 0.05); }, 80);
    } else {
      combo = 0;
    }

    current = null;
    spawnPiece();
    updateUI();
  }

  function endGame() {
    gameOver = true;
    current = null;
    showGameOver();
    beep(300, 0.2, 'sawtooth', 0.06);
    setTimeout(function () { beep(200, 0.3, 'sawtooth', 0.06); }, 150);
    setTimeout(function () { beep(100, 0.5, 'sawtooth', 0.06); }, 300);
      function endGame() {
    gameOver = true;
    current = null;
    showGameOver();
    beep(300, 0.2, 'sawtooth', 0.06);
    setTimeout(function () { beep(200, 0.3, 'sawtooth', 0.06); }, 150);
    setTimeout(function () { beep(100, 0.5, 'sawtooth', 0.06); }, 300);

    // --- НОВЫЙ КОД ---
    if (window.currentUserEmail) {
      fetch('/api/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: window.currentUserEmail, 
          score: score 
        })
      }).catch(err => console.error('Ошибка сохранения:', err));
    }
    // -----------------
  }
  }

  function startGame() {
    initAudio();
    if (window.hideMainMenu) window.hideMainMenu();

    board = createBoard();
    score = 0;
    linesCleared = 0;
    level = 1;
    combo = 0;
    dropInterval = 1000;
    dropCounter = 0;
    gameOver = false;
    paused = false;
    started = true;
    holdPiece = null;
    holdUsed = false;
    nextQueue = [];
    bag = [];
    particles = [];
    popups = [];
    flashRows = [];
    scheduledBursts = [];
    current = null;

    fillQueue();
    spawnPiece();
    updateUI();
    hideOverlay();
    fitApp();
  }

  function returnToMenu() {
    started = false;
    gameOver = false;
    paused = false;
    hideOverlay();
    if (window.showMainMenu) window.showMainMenu();
  }

  function spawnFirework(x, y) {
    const hue = Math.random() * 360;
    const count = 24 + Math.floor(Math.random() * 16);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 1.5 + Math.random() * 3.5;
      particles.push({
        x: x, y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.012 + Math.random() * 0.01,
        color: 'hsl(' + (hue + Math.random() * 60 - 30) + ', 100%, ' + (55 + Math.random() * 20) + '%)',
        size: 1.5 + Math.random() * 2
      });
    }
  }

  function showPopup(text, color) {
    popups.push({ text: text, color: color, x: W / 2, y: H / 2 - 60, life: 1.4 });
  }

  function updateEffects(dt) {
    const f = dt / 16.67;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * f;
      p.y += p.vy * f;
      p.vy += 0.06 * f;
      p.vx *= Math.pow(0.985, f);
      p.vy *= Math.pow(0.985, f);
      p.life -= p.decay * f;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.y -= 0.4 * f;
      p.life -= 0.012 * f;
      if (p.life <= 0) popups.splice(i, 1);
    }

    for (let i = flashRows.length - 1; i >= 0; i--) {
      flashRows[i].life -= 0.02 * f;
      if (flashRows[i].life <= 0) flashRows.splice(i, 1);
    }

    for (let i = scheduledBursts.length - 1; i >= 0; i--) {
      const b = scheduledBursts[i];
      b.t -= dt;
      if (b.t <= 0) {
        spawnFirework(b.x, b.y);
        scheduledBursts.splice(i, 1);
      }
    }
  }

  function drawGame() {
    const ctx = gameCtx;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(8, 16, 36, 0.88)';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(100, 150, 220, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= COLS; x++) {
      ctx.moveTo(x * BLOCK + 0.5, 0);
      ctx.lineTo(x * BLOCK + 0.5, H);
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.moveTo(0, y * BLOCK + 0.5);
      ctx.lineTo(W, y * BLOCK + 0.5);
    }
    ctx.stroke();

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = board[r] && board[r][c];
        if (cell) drawBlock(ctx, c * BLOCK, r * BLOCK, BLOCK, COLORS[cell.type], 1);
      }
    }

    for (let i = 0; i < flashRows.length; i++) {
      const fr = flashRows[i];
      ctx.fillStyle = 'rgba(255, 255, 220, ' + (fr.life * 0.55) + ')';
      ctx.fillRect(0, fr.row * BLOCK, W, BLOCK);
    }

    if (current && !gameOver) {
      const ghostY = getGhostY();
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
      ctx.lineWidth = 2;
      current.matrix.forEach(function (row, r) {
        row.forEach(function (v, c) {
          if (v) {
            rr(ctx, (current.x + c) * BLOCK + 3, (ghostY + r) * BLOCK + 3, BLOCK - 6, BLOCK - 6, 5);
            ctx.stroke();
          }
        });
      });
      ctx.restore();

      current.matrix.forEach(function (row, r) {
        row.forEach(function (v, c) {
          if (v) drawBlock(ctx, (current.x + c) * BLOCK, (current.y + r) * BLOCK, BLOCK, COLORS[current.type], 1, true);
        });
      });
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size * p.life), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (let i = 0; i < popups.length; i++) {
      const p = popups[i];
      const a = Math.min(1, p.life);
      if (a <= 0) continue;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.font = '700 30px "Russo One", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 25;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }

  function drawNext() {
    nextCtx.clearRect(0, 0, 140, 210);
    const slotH = 210 / 3;
    for (let i = 0; i < 3 && i < nextQueue.length; i++) {
      drawPieceInBox(nextCtx, nextQueue[i], 0, i * slotH, 140, slotH, 18);
    }
  }

  function drawHold() {
    holdCtx.clearRect(0, 0, 140, 70);
    if (holdPiece) {
      drawPieceInBox(holdCtx, holdPiece, 0, 0, 140, 70, 20, holdUsed ? 0.35 : 1);
    }
  }

  function updateUI() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    linesEl.textContent = linesCleared;
    drawNext();
    drawHold();
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
    overlay.innerHTML = '';
  }

  function showPause() {
    overlay.classList.remove('hidden');
    overlay.innerHTML =
      '<h1>⏸ Пауза</h1>' +
      '<p>Нажми <kbd>P</kbd> чтобы продолжить</p>' +
      '<div class="btn-row">' +
        '<button class="btn" data-action="resume">Продолжить</button>' +
        '<button class="btn ghost" data-action="menu">В меню</button>' +
      '</div>';
  }

  function showGameOver() {
    overlay.classList.remove('hidden');
    overlay.innerHTML =
      '<h1>❄️ Игра окончена ❄️</h1>' +
      '<p>Счёт: <span style="color:#ffd700;font-size:20px">' + score + '</span><br>' +
      'Линий: ' + linesCleared + ' · Уровень: ' + level + '</p>' +
      '<div class="btn-row">' +
        '<button class="btn" data-action="restart">Играть снова</button>' +
        '<button class="btn ghost" data-action="menu">В меню</button>' +
      '</div>' +
      '<p style="font-size:11px;margin-top:16px;color:#5a7a9a">Enter / Пробел</p>';
  }

  overlay.addEventListener('click', function (e) {
    const btn = e.target.closest('.btn');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'restart') startGame();
    else if (action === 'menu') returnToMenu();
    else if (action === 'resume') togglePause();
  });

  function togglePause() {
    if (!started || gameOver) return;
    paused = !paused;
    if (paused) showPause();
    else hideOverlay();
  }

  document.addEventListener('keydown', function (e) {
    const codes = [
      'ArrowLeft','ArrowRight','ArrowDown','ArrowUp',
      'Space','KeyZ','KeyX','KeyC','KeyP','Enter','ShiftLeft','ShiftRight'
    ];
    if (codes.indexOf(e.code) !== -1) e.preventDefault();

    if (!audioCtx) initAudio();

    if (!started || gameOver) {
      if (e.code === 'Enter' || e.code === 'Space') {
        startGame();
      }
      return;
    }

    if (e.code === 'KeyP') { togglePause(); return; }
    if (paused) return;

    switch (e.code) {
      case 'ArrowLeft':  move(-1); break;
      case 'ArrowRight': move(1);  break;
      case 'ArrowDown':  softDrop(); break;
      case 'ArrowUp':
      case 'KeyX':       rotate(1);  break;
      case 'KeyZ':       rotate(-1); break;
      case 'Space':      hardDrop(); break;
      case 'KeyC':
      case 'ShiftLeft':
      case 'ShiftRight': doHold();   break;
    }
  });

  const soundBtn = document.getElementById('sound-btn');
  if (soundBtn) {
    soundBtn.addEventListener('click', function () {
      window.TetrisGame.toggleSound();
    });
  }

  function fitApp() {
    const app = document.getElementById('app');
    if (!app) return;
    app.style.transform = 'none';
    const w = app.offsetWidth;
    const h = app.offsetHeight;
    if (w === 0 || h === 0) return;
    const scale = Math.min(1, (window.innerWidth - 16) / w, (window.innerHeight - 16) / h);
    app.style.transform = 'scale(' + scale + ')';
  }

  window.addEventListener('resize', function () {
    resizeBg();
    fitApp();
  });

  function loop(time) {
    if (!lastTime) lastTime = time;
    let dt = time - lastTime;
    lastTime = time;
    if (dt > 100) dt = 100;

    if (started && !paused && !gameOver) {
      dropCounter += dt;
      if (dropCounter > dropInterval) {
        dropCounter = 0;
        stepDown();
      }
    }

    if (!paused) updateEffects(dt);

    drawBackground(time, dt);
    if (started) drawGame();

    requestAnimationFrame(loop);
  }

  window.TetrisGame = {
    start: startGame,
    toggleSound: function () {
      soundEnabled = !soundEnabled;
      updateSoundUI();
      if (soundEnabled) { initAudio(); beep(660, 0.08, 'sine', 0.05); }
      return soundEnabled;
    },
    getSoundState: function () { return soundEnabled; }
  };

  resizeBg();
  board = createBoard();
  fitApp();
  requestAnimationFrame(loop);
})();