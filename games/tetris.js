window.TetrisGame = {
    start: function(canvas, email) {
        const ctx = canvas.getContext('2d');
        // Задаем размеры под Tetris (Игровое поле + Панель справа)
        canvas.width = 500;
        canvas.height = 600;

        const COLS = 10, ROWS = 20, BLOCK = 30;
        const W = COLS * BLOCK, H = ROWS * BLOCK;
        const OFFSET_X = 0; 
        const PANEL_X = 310; 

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

        function rr(c, x, y, w, h, r) {
            if (w < 0) { x += w; w = -w; }
            if (h < 0) { y += h; h = -h; }
            r = Math.min(r, w / 2, h / 2);
            c.beginPath();
            if (c.roundRect) {
                c.roundRect(x, y, w, h, r);
            } else {
                c.moveTo(x + r, y);
                c.arcTo(x + w, y, x + w, y + h, r);
                c.arcTo(x + w, y + h, x, y + h, r);
                c.arcTo(x, y + h, x, y, r);
                c.arcTo(x, y, x + w, y, r);
                c.closePath();
            }
        }

        function drawBlock(c, x, y, size, color, alpha = 1, glow = false) {
            if (alpha <= 0) return;
            const r = Math.max(3, size * 0.18);
            c.save();
            c.globalAlpha = alpha;
            if (glow) { c.shadowColor = color.glow; c.shadowBlur = 14; }
            c.fillStyle = color.fill;
            rr(c, x + 1, y + 1, size - 2, size - 2, r);
            c.fill();
            c.shadowBlur = 0;
            c.fillStyle = 'rgba(255,255,255,0.35)';
            rr(c, x + 3, y + 3, size - 6, size * 0.28, r * 0.7);
            c.fill();
            c.fillStyle = 'rgba(0,0,0,0.22)';
            rr(c, x + 3, y + size * 0.72, size - 6, size * 0.22, r * 0.7);
            c.fill();
            c.restore();
        }

        function drawPieceInBox(c, type, bx, by, bw, bh, blockSize, alpha = 1) {
            if (!type) return;
            const matrix = PIECES[type];
            let minR = 99, maxR = -1, minC = 99, maxC = -1;
            for (let r = 0; r < matrix.length; r++) {
                for (let col = 0; col < matrix[r].length; col++) {
                    if (matrix[r][col]) {
                        if (r < minR) minR = r; if (r > maxR) maxR = r;
                        if (col < minC) minC = col; if (col > maxC) maxC = col;
                    }
                }
            }
            if (maxR < 0) return;
            const w = (maxC - minC + 1) * blockSize;
            const h = (maxR - minR + 1) * blockSize;
            const ox = bx + (bw - w) / 2 - minC * blockSize;
            const oy = by + (bh - h) / 2 - minR * blockSize;
            for (let r = minR; r <= maxR; r++) {
                for (let col = minC; col <= maxC; col++) {
                    if (matrix[r][col]) drawBlock(c, ox + col * blockSize, oy + r * blockSize, blockSize, COLORS[type], alpha);
                }
            }
        }

        let board = [], current = null, nextQueue = [], holdPiece = null, holdUsed = false;
        let score = 0, linesCleared = 0, level = 1, combo = 0;
        let dropCounter = 0, dropInterval = 1000, lastTime = 0;
        let isRunning = true, isPaused = false, gameOver = false;
        let bag = [], particles = [], popups = [], flashRows = [], scheduledBursts = [];
        let audioCtx = null;

        function beep(freq, dur, type = 'sine', vol = 0.05) {
            try {
                if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                if (audioCtx.state === 'suspended') audioCtx.resume();
                const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
                osc.type = type; osc.frequency.value = freq;
                gain.gain.setValueAtTime(vol, audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
                osc.connect(gain); gain.connect(audioCtx.destination);
                osc.start(); osc.stop(audioCtx.currentTime + dur + 0.02);
            } catch (e) {}
        }

        const handleKeyDown = (e) => {
            if (!isRunning) return;
            if (['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','KeyZ','KeyX','KeyC','KeyP'].includes(e.code)) e.preventDefault();
            if (e.code === 'KeyP') { isPaused = !isPaused; return; }
            if (isPaused || gameOver) return;
            switch (e.code) {
                case 'ArrowLeft': move(-1); break;
                case 'ArrowRight': move(1); break;
                case 'ArrowDown': softDrop(); break;
                case 'ArrowUp': case 'KeyX': rotate(1); break;
                case 'KeyZ': rotate(-1); break;
                case 'Space': hardDrop(); break;
                case 'KeyC': case 'ShiftLeft': case 'ShiftRight': doHold(); break;
            }
        };
        document.addEventListener('keydown', handleKeyDown);

        function createBoard() { return Array.from({ length: ROWS }, () => Array(COLS).fill(null)); }
        function nextFromBag() {
            if (bag.length === 0) {
                bag = Object.keys(PIECES);
                for (let i = bag.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; }
            }
            return bag.pop();
        }
        function fillQueue() { while (nextQueue.length < 3) nextQueue.push(nextFromBag()); }
        function createPiece(type) {
            const matrix = PIECES[type].map(row => row.slice());
            return { type, matrix, x: Math.floor((COLS - matrix[0].length) / 2), y: 0 };
        }
        function collide(piece, b) {
            const m = piece.matrix;
            for (let r = 0; r < m.length; r++) {
                for (let c = 0; c < m[r].length; c++) {
                    if (!m[r][c]) continue;
                    const by = piece.y + r, bx = piece.x + c;
                    if (bx < 0 || bx >= COLS || by >= ROWS) return true;
                    if (by >= 0 && b[by][bx]) return true;
                }
            }
            return false;
        }
        function rotateMatrix(m, dir) {
            const N = m.length; const res = Array.from({ length: N }, () => Array(N).fill(0));
            for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
                if (!m[r][c]) continue;
                if (dir > 0) res[c][N - 1 - r] = 1; else res[N - 1 - c][r] = 1;
            }
            return res;
        }
        function getGhostY() {
            let y = current.y;
            while (!collide({ matrix: current.matrix, x: current.x, y: y + 1 }, board)) y++;
            return y;
        }
        function spawnPiece() {
            fillQueue(); current = createPiece(nextQueue.shift()); fillQueue(); holdUsed = false;
            if (collide(current, board)) endGame();
        }
        function move(dir) { if (!current) return; current.x += dir; if (collide(current, board)) current.x -= dir; }
        function rotate(dir) {
            if (!current) return;
            const rotated = rotateMatrix(current.matrix, dir);
            const kicks = [0, -1, 1, -2, 2];
            for (let i = 0; i < kicks.length; i++) {
                const dx = kicks[i];
                if (!collide({ matrix: rotated, x: current.x + dx, y: current.y }, board)) {
                    current.matrix = rotated; current.x += dx; beep(340, 0.04, 'sine', 0.02); return;
                }
            }
        }
        function stepDown() {
            if (!current) return;
            current.y++;
            if (collide(current, board)) { current.y--; lockPiece(); }
        }
        function softDrop() {
            if (!current) return;
            current.y++;
            if (collide(current, board)) { current.y--; lockPiece(); } else { score += 1; }
            dropCounter = 0;
        }
        function hardDrop() {
            if (!current) return;
            let dist = 0;
            while (!collide({ matrix: current.matrix, x: current.x, y: current.y + 1 }, board)) { current.y++; dist++; }
            score += dist * 2; beep(120, 0.08, 'square', 0.05); lockPiece();
        }
        function doHold() {
            if (!current || holdUsed) return;
            holdUsed = true; const type = current.type;
            if (holdPiece) current = createPiece(holdPiece);
            else { fillQueue(); current = createPiece(nextQueue.shift()); fillQueue(); }
            holdPiece = type; if (collide(current, board)) endGame(); beep(500, 0.06, 'sine', 0.03);
        }
        function clearLines() {
            const cleared = [];
            for (let r = ROWS - 1; r >= 0; r--) { if (board[r].every(cell => cell !== null)) cleared.push(r); }
            if (cleared.length === 0) return 0;
            cleared.forEach((r, idx) => {
                flashRows.push({ row: r, life: 1 });
                const burstCount = cleared.length >= 4 ? 3 : 2;
                for (let b = 0; b < burstCount; b++) {
                    const x = OFFSET_X + (0.15 + Math.random() * 0.7) * W;
                    const y = r * BLOCK + BLOCK / 2;
                    scheduledBursts.push({ x, y, t: 30 + b * 90 + idx * 40 });
                }
            });
            cleared.sort((a, b) => b - a).forEach(r => { board.splice(r, 1); board.unshift(Array(COLS).fill(null)); });
            return cleared.length;
        }
        function lockPiece() {
            if (!current) return;
            current.matrix.forEach((row, r) => row.forEach((v, c) => {
                if (v) { const by = current.y + r, bx = current.x + c; if (by >= 0 && by < ROWS && bx >= 0 && bx < COLS) board[by][bx] = { type: current.type }; }
            }));
            const n = clearLines();
            if (n > 0) {
                combo++; const base = LINE_SCORES[n] || 0; const bonus = combo > 1 ? (combo - 1) * 30 : 0;
                score += (base + bonus) * level; linesCleared += n;
                const newLevel = Math.floor(linesCleared / 10) + 1;
                if (newLevel > level) { level = newLevel; dropInterval = Math.max(80, 1000 - (level - 1) * 80); showPopup('Уровень ' + level, '#4dd0e1'); }
                const msgs = { 1: ['Отлично!', 'Хорошо!'], 2: ['Двойной!'], 3: ['Тройной!'], 4: ['ТЕТРИС!', 'САЛЮТ!'] };
                const arr = msgs[Math.min(n, 4)]; let msg = arr[Math.floor(Math.random() * arr.length)];
                if (combo > 1) msg += ' x' + combo; showPopup(msg, '#ffd700');
                beep(400 + n * 120, 0.15, 'triangle', 0.06);
            } else { combo = 0; }
            current = null; spawnPiece();
        }
        function endGame() {
            gameOver = true; current = null;
            if (email) {
                fetch('/api/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, score }) }).catch(err => console.error(err));
            }
        }
        function spawnFirework(x, y) {
            const hue = Math.random() * 360;
            for (let i = 0; i < 24; i++) {
                const angle = (i / 24) * Math.PI * 2 + Math.random() * 0.3;
                const speed = 1.5 + Math.random() * 3.5;
                particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, decay: 0.015, color: `hsl(${hue + Math.random() * 60}, 100%, 60%)`, size: 1.5 + Math.random() * 2 });
            }
        }
        function showPopup(text, color) { popups.push({ text, color, x: OFFSET_X + W / 2, y: H / 2 - 60, life: 1.4 }); }
        function updateEffects(dt) {
            const f = dt / 16.67;
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i]; p.x += p.vx * f; p.y += p.vy * f; p.vy += 0.06 * f; p.life -= p.decay * f;
                if (p.life <= 0) particles.splice(i, 1);
            }
            for (let i = popups.length - 1; i >= 0; i--) {
                const p = popups[i]; p.y -= 0.4 * f; p.life -= 0.012 * f; if (p.life <= 0) popups.splice(i, 1);
            }
            for (let i = flashRows.length - 1; i >= 0; i--) { flashRows[i].life -= 0.02 * f; if (flashRows[i].life <= 0) flashRows.splice(i, 1); }
            for (let i = scheduledBursts.length - 1; i >= 0; i--) { const b = scheduledBursts[i]; b.t -= dt; if (b.t <= 0) { spawnFirework(b.x, b.y); scheduledBursts.splice(i, 1); } }
        }

        function draw() {
            if (!isRunning) return;
            ctx.fillStyle = '#0d1a33'; ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Поле
            ctx.fillStyle = 'rgba(8, 16, 36, 0.88)'; ctx.fillRect(OFFSET_X, 0, W, H);
            ctx.strokeStyle = 'rgba(100, 150, 220, 0.10)'; ctx.lineWidth = 1; ctx.beginPath();
            for (let x = 0; x <= COLS; x++) { ctx.moveTo(OFFSET_X + x * BLOCK + 0.5, 0); ctx.lineTo(OFFSET_X + x * BLOCK + 0.5, H); }
            for (let y = 0; y <= ROWS; y++) { ctx.moveTo(OFFSET_X, y * BLOCK + 0.5); ctx.lineTo(OFFSET_X + W, y * BLOCK + 0.5); }
            ctx.stroke();

            for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const cell = board[r] && board[r][c]; if (cell) drawBlock(ctx, OFFSET_X + c * BLOCK, r * BLOCK, BLOCK, COLORS[cell.type]); }
            for (let i = 0; i < flashRows.length; i++) { ctx.fillStyle = `rgba(255, 255, 220, ${flashRows[i].life * 0.55})`; ctx.fillRect(OFFSET_X, flashRows[i].row * BLOCK, W, BLOCK); }

            if (current && !gameOver) {
                const ghostY = getGhostY();
                ctx.save(); ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)'; ctx.lineWidth = 2;
                current.matrix.forEach((row, r) => row.forEach((v, c) => { if (v) { rr(ctx, OFFSET_X + (current.x + c) * BLOCK + 3, (ghostY + r) * BLOCK + 3, BLOCK - 6, BLOCK - 6, 5); ctx.stroke(); } }));
                ctx.restore();
                current.matrix.forEach((row, r) => row.forEach((v, c) => { if (v) drawBlock(ctx, OFFSET_X + (current.x + c) * BLOCK, (current.y + r) * BLOCK, BLOCK, COLORS[current.type], 1, true); }));
            }

            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < particles.length; i++) { const p = particles[i]; ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * p.life), 0, Math.PI * 2); ctx.fill(); }
            ctx.restore();

            for (let i = 0; i < popups.length; i++) { const p = popups[i]; if (p.life <= 0) continue; ctx.save(); ctx.globalAlpha = Math.min(1, p.life); ctx.fillStyle = p.color; ctx.font = '700 24px "Russo One", sans-serif'; ctx.textAlign = 'center'; ctx.shadowColor = p.color; ctx.shadowBlur = 25; ctx.fillText(p.text, p.x, p.y); ctx.restore(); }

            // Панель
            ctx.fillStyle = '#1a2a4a'; rr(ctx, PANEL_X, 0, 180, 600, 10); ctx.fill();
            ctx.fillStyle = '#8ab4f8'; ctx.font = '14px "Russo One", sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('СЧЁТ', PANEL_X + 90, 30); ctx.fillStyle = '#ffd700'; ctx.font = '24px "Russo One", sans-serif'; ctx.fillText(score.toString(), PANEL_X + 90, 60);
            ctx.fillStyle = '#8ab4f8'; ctx.font = '14px "Russo One", sans-serif'; ctx.fillText('УРОВЕНЬ', PANEL_X + 45, 100); ctx.fillText('ЛИНИИ', PANEL_X + 135, 100);
            ctx.fillStyle = '#ffd700'; ctx.font = '18px "Russo One", sans-serif'; ctx.fillText(level.toString(), PANEL_X + 45, 125); ctx.fillText(linesCleared.toString(), PANEL_X + 135, 125);
            ctx.fillStyle = '#8ab4f8'; ctx.font = '14px "Russo One", sans-serif'; ctx.fillText('ДАЛЕЕ', PANEL_X + 90, 170);
            nextQueue.forEach((type, i) => drawPieceInBox(ctx, type, PANEL_X + 20, 180 + i * 70, 140, 70, 20));
            ctx.fillStyle = '#8ab4f8'; ctx.font = '14px "Russo One", sans-serif'; ctx.fillText('ХРАНИЛИЩЕ', PANEL_X + 90, 400);
            if (holdPiece) drawPieceInBox(ctx, holdPiece, PANEL_X + 20, 420, 140, 70, 20, holdUsed ? 0.35 : 1);

            if (isPaused) {
                ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(OFFSET_X, 0, W, H);
                ctx.fillStyle = '#ffd700'; ctx.font = '30px "Russo One", sans-serif'; ctx.fillText('ПАУЗА', OFFSET_X + W / 2, H / 2);
                ctx.font = '16px "Segoe UI", sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('Нажмите P чтобы продолжить', OFFSET_X + W / 2, H / 2 + 30);
            }
            if (gameOver) {
                ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(OFFSET_X, 0, W, H);
                ctx.fillStyle = '#ff4d4d'; ctx.font = '30px "Russo One", sans-serif'; ctx.fillText('ИГРА ОКОНЧЕНА', OFFSET_X + W / 2, H / 2 - 20);
                ctx.fillStyle = '#fff'; ctx.font = '20px "Russo One", sans-serif'; ctx.fillText('Счёт: ' + score, OFFSET_X + W / 2, H / 2 + 30);
            }
        }

        function loop(time) {
            if (!isRunning) return;
            if (!lastTime) lastTime = time;
            let dt = time - lastTime; lastTime = time; if (dt > 100) dt = 100;
            if (!isPaused && !gameOver) { dropCounter += dt; if (dropCounter > dropInterval) { dropCounter = 0; stepDown(); } updateEffects(dt); }
            draw(); requestAnimationFrame(loop);
        }

        // Инициализация
        board = createBoard(); score = 0; linesCleared = 0; level = 1; combo = 0; dropInterval = 1000; dropCounter = 0; gameOver = false; isPaused = false; holdPiece = null; holdUsed = false; nextQueue = []; bag = []; particles = []; popups = []; flashRows = []; scheduledBursts = [];
        fillQueue(); spawnPiece(); requestAnimationFrame(loop);

        return {
            stop: function() {
                isRunning = false;
                document.removeEventListener('keydown', handleKeyDown);
            }
        };
    }
};