window.MarioGame = {
    start: function(canvas, email) {
        const ctx = canvas.getContext('2d');
        canvas.width = 800;
        canvas.height = 400;

        let isRunning = true;
        let score = 0;
        let frameCount = 0;
        const scoreEl = document.getElementById('game-score');
        const btnRestart = document.getElementById('btn-restart');
        btnRestart.style.display = 'none'; 

        const player = {
            x: 50, y: 200, w: 24, h: 32,
            vx: 0, vy: 0,
            speed: 4, jumpPower: -13.5, gravity: 0.6,
            grounded: false, facing: 1,
            isDead: false
        };

        const keys = {};
        const handleKey = (e) => {
            keys[e.code] = e.type === 'keydown';
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        };
        document.addEventListener('keydown', handleKey);
        document.addEventListener('keyup', handleKey);

        let cameraX = 0;

        // --- УРОВЕНЬ ---
        const levelBlocks = [
            { x: 0, y: 360, w: 400, h: 40, type: 'ground' },
            { x: 500, y: 360, w: 300, h: 40, type: 'ground' },
            { x: 900, y: 360, w: 500, h: 40, type: 'ground' },
            { x: 1500, y: 360, w: 600, h: 40, type: 'ground' },
            { x: 2200, y: 360, w: 800, h: 40, type: 'ground' },

            { x: 200, y: 260, w: 96, h: 20, type: 'brick', broken: false },
            { x: 350, y: 200, w: 64, h: 20, type: 'brick', broken: false },
            { x: 600, y: 220, w: 128, h: 20, type: 'brick', broken: false },
            { x: 1000, y: 250, w: 96, h: 20, type: 'brick', broken: false },
            { x: 1600, y: 200, w: 128, h: 20, type: 'brick', broken: false },
            { x: 2300, y: 240, w: 96, h: 20, type: 'brick', broken: false },
        ];

        const waterZones = [
            { x: 400, y: 380, w: 100, h: 20 },
            { x: 800, y: 380, w: 100, h: 20 },
            { x: 1400, y: 380, w: 100, h: 20 }
        ];

        const pipes = [
            { x: 450, y: 300, w: 50, h: 60, flower: { active: false, yOffset: 0, timer: 0, state: 'hidden' } }, 
            { x: 1300, y: 300, w: 50, h: 60, flower: { active: false, yOffset: 0, timer: 0, state: 'hidden' } },
            { x: 2100, y: 300, w: 50, h: 60, flower: { active: false, yOffset: 0, timer: 0, state: 'hidden' } }
        ];

        let coins = [
            { x: 240, y: 220, r: 8, collected: false },
            { x: 380, y: 160, r: 8, collected: false },
            { x: 650, y: 180, r: 8, collected: false },
            { x: 1040, y: 210, r: 8, collected: false },
            { x: 1650, y: 160, r: 8, collected: false },
            { x: 2350, y: 200, r: 8, collected: false },
        ];

        let enemies = [
            { x: 150, y: 332, w: 28, h: 28, vx: 1.2, minX: 0, maxX: 400, alive: true },
            { x: 700, y: 332, w: 28, h: 28, vx: -1.2, minX: 500, maxX: 800, alive: true },
            { x: 1100, y: 332, w: 28, h: 28, vx: 1.5, minX: 900, maxX: 1400, alive: true },
            { x: 1800, y: 332, w: 28, h: 28, vx: -1.0, minX: 1500, maxX: 2100, alive: true },
            { x: 2400, y: 332, w: 28, h: 28, vx: 1.0, minX: 2200, maxX: 2600, alive: true },
        ];

        const flag = { x: 2950, y: 100, w: 10, h: 260, activated: false };
        let particles = [];

        function spawnParticles(x, y, color) {
            for (let i = 0; i < 10; i++) {
                particles.push({
                    x, y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6 - 2,
                    life: 1, color, size: Math.random() * 3 + 2
                });
            }
        }

        function endGame(reason) {
            if (player.isDead) return;
            player.isDead = true;
            isRunning = false;
            btnRestart.style.display = 'inline-block';

            if (email && score > 0) {
                fetch('/api/score', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, score, game: 'mario' })
                }).catch(err => console.error(err));
            }

            setTimeout(() => {
                if (!isRunning) {
                    ctx.fillStyle = 'rgba(0,0,0,0.85)';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.fillStyle = '#ff4d4d';
                    ctx.font = '40px "Russo One", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20);
                    ctx.fillStyle = '#fff';
                    ctx.font = '24px "Russo One", sans-serif';
                    ctx.fillText('Счёт: ' + score, canvas.width / 2, canvas.height / 2 + 30);
                }
            }, 300);
        }

        function winLevel() {
            if (player.isDead) return;
            player.isDead = true;
            isRunning = false;
            score += 1000;
            if (scoreEl) scoreEl.textContent = 'Очки: ' + score;

            if (email) {
                fetch('/api/score', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, score, game: 'mario' })
                }).catch(err => console.error(err));
            }
            
            btnRestart.style.display = 'inline-block';

            let slideY = player.y;
            const slideInterval = setInterval(() => {
                if (slideY < 300) {
                    slideY += 5;
                    player.y = slideY;
                    draw(); // Отрисовываем спуск по флагу
                } else {
                    clearInterval(slideInterval);
                    drawVictoryScreen(); // Показываем экран победы
                }
            }, 30);
        }

        // --- НОВАЯ ФУНКЦИЯ ДЛЯ ЭКРАНА ПОБЕДЫ ---
        function drawVictoryScreen() {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.textAlign = 'center';

            // Надпись "ПОБЕДА!"
            ctx.fillStyle = '#ffd700';
            ctx.font = '70px "Russo One", sans-serif';
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 30;
            ctx.fillText('ПОБЕДА!', canvas.width / 2, canvas.height / 2 - 30);
            ctx.shadowBlur = 0;

            // Счёт
            ctx.fillStyle = '#fff';
            ctx.font = '32px "Russo One", sans-serif';
            ctx.fillText('Финальный счёт: ' + score, canvas.width / 2, canvas.height / 2 + 40);

            // Подзаголовок
            ctx.font = '18px "Segoe UI", sans-serif';
            ctx.fillStyle = '#b8d0f0';
            ctx.fillText('Вы спасли Новый Год!', canvas.width / 2, canvas.height / 2 + 90);
            
            // Кнопка рестарта (дублируем на канвасе для удобства)
            ctx.fillStyle = '#4caf50';
            ctx.fillRect(canvas.width / 2 - 80, canvas.height / 2 + 120, 160, 40);
            ctx.fillStyle = '#fff';
            ctx.font = '20px "Russo One", sans-serif';
            ctx.fillText('Играть снова', canvas.width / 2, canvas.height / 2 + 148);
        }

        function update() {
            if (!isRunning || player.isDead) return;
            frameCount++;

            if (keys['ArrowLeft'] || keys['KeyA']) { player.vx = -player.speed; player.facing = -1; }
            else if (keys['ArrowRight'] || keys['KeyD']) { player.vx = player.speed; player.facing = 1; }
            else { player.vx *= 0.8; }

            if ((keys['Space'] || keys['ArrowUp'] || keys['KeyW']) && player.grounded) {
                player.vy = player.jumpPower;
                player.grounded = false;
                spawnParticles(player.x + player.w/2, player.y + player.h, '#fff');
            }

            player.vy += player.gravity;
            player.x += player.vx;
            player.y += player.vy;

            if (player.x > canvas.width / 2) {
                cameraX = player.x - canvas.width / 2;
            } else {
                cameraX = 0;
            }

            player.grounded = false;

            // 1. Коллизия с блоками
            levelBlocks.forEach(block => {
                if (block.broken) return;
                if (player.x + player.w > block.x && player.x < block.x + block.w &&
                    player.y + player.h > block.y && player.y < block.y + block.h) {

                    if (player.vy > 0 && player.y + player.h - player.vy <= block.y + 5) {
                        player.y = block.y - player.h;
                        player.vy = 0;
                        player.grounded = true;
                    }
                    else if (player.vy < 0 && player.y - player.vy >= block.y + block.h - 5) {
                        player.y = block.y + block.h;
                        player.vy = 0;
                        if (block.type === 'brick') {
                            block.broken = true;
                            score += 10;
                            spawnParticles(block.x + 16, block.y + 16, '#d84315');
                        }
                    }
                }
            });

            // 2. Коллизия с трубами
            pipes.forEach(pipe => {
                if (player.x + player.w > pipe.x && player.x < pipe.x + pipe.w &&
                    player.y + player.h > pipe.y && player.y < pipe.y + pipe.h) {

                    if (player.vy > 0 && player.y + player.h - player.vy <= pipe.y + 5) {
                        player.y = pipe.y - player.h;
                        player.vy = 0;
                        player.grounded = true;
                    }
                    else if (player.vx > 0 && player.x + player.w - player.vx <= pipe.x + 5) {
                        player.x = pipe.x - player.w;
                    }
                    else if (player.vx < 0 && player.x - player.vx >= pipe.x + pipe.w - 5) {
                        player.x = pipe.x + pipe.w;
                    }
                }
            });

            if (player.y > canvas.height) {
                endGame('fall');
            }

            waterZones.forEach(water => {
                if (player.x + player.w > water.x && player.x < water.x + water.w &&
                    player.y + player.h > water.y - 10) {
                    endGame('water');
                }
            });

            // 3. Логика цветов
            pipes.forEach(pipe => {
                const f = pipe.flower;
                if (!player.isDead) {
                    if (f.state === 'hidden') {
                        f.timer++;
                        if (f.timer > 120) { f.state = 'up'; f.timer = 0; }
                    } else if (f.state === 'up') {
                        f.yOffset -= 1;
                        if (f.yOffset <= -35) { f.state = 'wait'; f.timer = 0; }
                    } else if (f.state === 'wait') {
                        f.timer++;
                        if (f.timer > 120) { f.state = 'down'; f.timer = 0; }
                    } else if (f.state === 'down') {
                        f.yOffset += 1;
                        if (f.yOffset >= 0) { f.state = 'hidden'; f.timer = 0; }
                    }
                }

                if (f.state === 'up' || f.state === 'wait') {
                    const flowerX = pipe.x + pipe.w / 2 - 15;
                    const flowerY = pipe.y - 35 + f.yOffset;
                    if (player.x + player.w > flowerX && player.x < flowerX + 30 &&
                        player.y + player.h > flowerY && player.y < flowerY + 35) {
                        endGame('flower');
                    }
                }
            });

            enemies.forEach(e => {
                if (!e.alive) return;
                e.x += e.vx;
                if (e.x <= e.minX || e.x + e.w >= e.maxX) e.vx *= -1;

                if (player.x + player.w > e.x && player.x < e.x + e.w &&
                    player.y + player.h > e.y && player.y < e.y + e.h) {
                    if (player.vy > 0 && player.y + player.h - player.vy <= e.y + 10) {
                        e.alive = false;
                        player.vy = -8;
                        score += 100;
                        if (scoreEl) scoreEl.textContent = 'Очки: ' + score;
                        spawnParticles(e.x + e.w/2, e.y + e.h/2, '#8b4513');
                    } else {
                        endGame('enemy');
                    }
                }
            });

            coins.forEach(c => {
                if (!c.collected) {
                    const dx = (player.x + player.w/2) - c.x;
                    const dy = (player.y + player.h/2) - c.y;
                    if (Math.sqrt(dx*dx + dy*dy) < 25) {
                        c.collected = true;
                        score += 50;
                        if (scoreEl) scoreEl.textContent = 'Очки: ' + score;
                        spawnParticles(c.x, c.y, '#ffd700');
                    }
                }
            });

            if (!flag.activated && player.x + player.w > flag.x && player.x < flag.x + flag.w) {
                flag.activated = true;
                winLevel();
            }

            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.life -= 0.03;
                if (p.life <= 0) particles.splice(i, 1);
            }
        }

        function drawMario(x, y, w, h, facing, isDead) {
            ctx.save();
            ctx.translate(x + w/2 - cameraX, y + h/2);
            if (facing === -1) ctx.scale(-1, 1);
            if (isDead) ctx.rotate(Math.PI / 4);

            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath(); ctx.ellipse(0, h/2, w/2, 4, 0, 0, Math.PI*2); ctx.fill();

            ctx.fillStyle = '#e53935';
            ctx.fillRect(-w/2, -h/2, w, h/3);
            ctx.fillRect(-w/2, -h/4, w/2, 4);

            ctx.fillStyle = '#ffccb0';
            ctx.fillRect(-w/2 + 4, -h/2 + h/3, w - 8, h/3);
            ctx.fillStyle = '#000';
            ctx.fillRect(0, -h/2 + h/3 + 4, 3, 4);
            ctx.fillStyle = '#5d4037';
            ctx.fillRect(-w/2 + 2, -h/2 + h/3 + 8, w - 4, 3);

            ctx.fillStyle = '#e53935';
            ctx.fillRect(-w/2, 0, w, h/4);
            ctx.fillStyle = '#1e88e5';
            ctx.fillRect(-w/2 + 2, h/4, w - 4, h/2);
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(-w/4, h/3, 3, 3); ctx.fillRect(w/4 - 3, h/3, 3, 3);
            ctx.fillStyle = '#4e342e';
            ctx.fillRect(-w/2, h - h/4, w/2, h/4); ctx.fillRect(0, h - h/4, w/2, h/4);
            ctx.restore();
        }

        function drawGoomba(x, y, w, h, vx) {
            ctx.save();
            ctx.translate(x + w/2 - cameraX, y + h/2);
            const walkBob = Math.sin(frameCount * 0.2) * 2;
            if (vx > 0) ctx.scale(-1, 1);

            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath(); ctx.ellipse(0, h/2, w/2, 3, 0, 0, Math.PI*2); ctx.fill();

            ctx.fillStyle = '#f5b041';
            ctx.fillRect(-w/2 + 4, h/2 - 6 + walkBob, 8, 6);
            ctx.fillRect(w/2 - 12, h/2 - 6 - walkBob, 8, 6);

            ctx.fillStyle = '#d7b49e';
            ctx.beginPath(); ctx.ellipse(0, 2, w/2 - 2, h/2 - 4, 0, 0, Math.PI); ctx.fill();

            ctx.fillStyle = '#8b4513';
            ctx.beginPath(); ctx.ellipse(0, 0, w/2, h/2.5, 0, Math.PI, 0); ctx.fill();

            ctx.fillStyle = '#000';
            ctx.fillRect(-6, -2, 3, 5); ctx.fillRect(3, -2, 3, 5);
            ctx.fillStyle = '#fff';
            ctx.fillRect(-7, -4, 5, 2); ctx.fillRect(2, -4, 5, 2);
            ctx.restore();
        }

        function draw() {
            const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            skyGrad.addColorStop(0, '#4facfe');
            skyGrad.addColorStop(1, '#00f2fe');
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            for (let i = 0; i < 10; i++) {
                const cx = (i * 300 - cameraX * 0.3) % (canvas.width + 200);
                ctx.beginPath();
                ctx.arc(cx, 80 + (i%3)*20, 20, 0, Math.PI*2);
                ctx.arc(cx+25, 70 + (i%3)*20, 25, 0, Math.PI*2);
                ctx.fill();
            }

            waterZones.forEach(water => {
                const waterGrad = ctx.createLinearGradient(0, water.y, 0, water.y + water.h);
                waterGrad.addColorStop(0, '#29b6f6');
                waterGrad.addColorStop(1, '#0277bd');
                ctx.fillStyle = waterGrad;
                ctx.fillRect(water.x - cameraX, water.y, water.w, water.h);
            });

            levelBlocks.forEach(block => {
                if (block.broken) return;
                const bx = block.x - cameraX;
                if (block.type === 'ground') {
                    ctx.fillStyle = '#8d6e63'; ctx.fillRect(bx, block.y, block.w, block.h);
                    ctx.fillStyle = '#4caf50'; ctx.fillRect(bx, block.y, block.w, 10);
                } else if (block.type === 'brick') {
                    ctx.fillStyle = '#d84315'; ctx.fillRect(bx, block.y, block.w, block.h);
                    ctx.strokeStyle = '#bf360c'; ctx.lineWidth = 2;
                    for (let i = 0; i < block.w; i += 32) ctx.strokeRect(bx + i, block.y, 32, block.h);
                }
            });

            pipes.forEach(pipe => {
                const px = pipe.x - cameraX;
                ctx.fillStyle = '#2e7d32'; ctx.fillRect(px + 5, pipe.y, pipe.w - 10, pipe.h);
                ctx.fillRect(px, pipe.y, pipe.w, 15);
                ctx.fillStyle = '#4caf50'; ctx.fillRect(px + 5, pipe.y + 5, pipe.w - 10, 10);

                const f = pipe.flower;
                if (f.state !== 'hidden') {
                    const fx = px + pipe.w / 2;
                    const fy = pipe.y - 35 + f.yOffset;
                    ctx.fillStyle = '#2e7d32'; ctx.fillRect(fx - 3, fy + 10, 6, 30);
                    ctx.fillStyle = '#d32f2f'; ctx.beginPath(); ctx.arc(fx, fy + 10, 15, 0, Math.PI*2); ctx.fill();
                    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx, fy + 10, 8, 0, Math.PI*2); ctx.fill();
                    ctx.fillStyle = '#000';
                    ctx.beginPath();
                    ctx.moveTo(fx - 6, fy + 10); ctx.lineTo(fx - 3, fy + 14); ctx.lineTo(fx, fy + 10);
                    ctx.lineTo(fx + 3, fy + 14); ctx.lineTo(fx + 6, fy + 10);
                    ctx.fill();
                }
            });

            coins.forEach(c => {
                if (!c.collected) {
                    const spin = Math.abs(Math.sin(frameCount * 0.1));
                    ctx.fillStyle = '#ffd700';
                    ctx.beginPath(); ctx.ellipse(c.x - cameraX, c.y, c.r * spin, c.r, 0, 0, Math.PI * 2); ctx.fill();
                }
            });

            enemies.forEach(e => { if (e.alive) drawGoomba(e.x, e.y, e.w, e.h, e.vx); });
            drawMario(player.x, player.y, player.w, player.h, player.facing, player.isDead);

            if (!flag.activated) {
                const fx = flag.x - cameraX;
                ctx.fillStyle = '#888'; ctx.fillRect(fx, flag.y, 6, flag.h);
                ctx.fillStyle = '#ff4d4d';
                ctx.beginPath();
                ctx.moveTo(fx + 6, flag.y + 10); ctx.lineTo(fx + 50, flag.y + 30); ctx.lineTo(fx + 6, flag.y + 50); ctx.fill();
            }

            particles.forEach(p => {
                ctx.globalAlpha = p.life; ctx.fillStyle = p.color;
                ctx.beginPath(); ctx.arc(p.x - cameraX, p.y, p.size, 0, Math.PI * 2); ctx.fill();
            });
            ctx.globalAlpha = 1;
        }

        function loop() {
            if (!isRunning) return;
            update();
            draw();
            requestAnimationFrame(loop);
        }
        loop();

        return {
            stop: () => {
                isRunning = false;
                document.removeEventListener('keydown', handleKey);
                document.removeEventListener('keyup', handleKey);
                if (scoreEl) scoreEl.textContent = 'Очки: 0';
                btnRestart.style.display = 'none';
            }
        };
    }
};