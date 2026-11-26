window.MarioGame = {
    start: function(canvas, email) {
        const ctx = canvas.getContext('2d');
        // Увеличиваем экран для большего пространства
        canvas.width = 800;
        canvas.height = 400;
        
        let isRunning = true;
        let score = 0;
        let frameCount = 0;
        const scoreEl = document.getElementById('game-score');

        // --- ФИЗИКА И ИГРОК ---
        const player = {
            x: 50, y: 200, w: 24, h: 32,
            vx: 0, vy: 0,
            speed: 4, jumpPower: -11.5, gravity: 0.6,
            grounded: false, facing: 1, // 1 = вправо, -1 = влево
            isDead: false
        };

        const keys = {};
        const handleKey = (e) => {
            keys[e.code] = e.type === 'keydown';
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        };
        document.addEventListener('keydown', handleKey);
        document.addEventListener('keyup', handleKey);

        // --- УРОВЕНЬ (ПЛАТФОРМЫ, ОЗЕРО) ---
        // type: 'ground' (земля) или 'platform' (висячий блок)
        const platforms = [
            { x: 0, y: 360, w: 250, h: 40, type: 'ground' },    // Земля слева
            { x: 550, y: 360, w: 250, h: 40, type: 'ground' },  // Земля справа
            { x: 200, y: 260, w: 100, h: 20, type: 'platform' },// Платформа 1
            { x: 380, y: 200, w: 120, h: 20, type: 'platform' },// Платформа 2
            { x: 600, y: 250, w: 100, h: 20, type: 'platform' } // Платформа 3
        ];

        // Озеро (смертельная зона)
        const lake = { x: 250, y: 380, w: 300, h: 20 };

        // --- МОНЕТКИ ---
        let coins = [
            { x: 230, y: 220, r: 8, collected: false },
            { x: 270, y: 220, r: 8, collected: false },
            { x: 420, y: 160, r: 8, collected: false },
            { x: 460, y: 160, r: 8, collected: false },
            { x: 630, y: 210, r: 8, collected: false },
            { x: 670, y: 210, r: 8, collected: false }
        ];

        // --- ВРАГИ (ГРИБОЧКИ) ---
        let enemies = [
            { x: 220, y: 232, w: 28, h: 28, vx: 1.5, minX: 200, maxX: 270, alive: true, type: 'goomba' },
            { x: 400, y: 172, w: 28, h: 28, vx: -1.5, minX: 380, maxX: 480, alive: true, type: 'goomba' },
            { x: 650, y: 332, w: 28, h: 28, vx: 1.2, minX: 550, maxX: 780, alive: true, type: 'goomba' }
        ];

        // --- ЧАСТИЦЫ И ЭФФЕКТЫ ---
        let particles = [];
        let clouds = [
            { x: 100, y: 80, speed: 0.5, scale: 1 },
            { x: 400, y: 120, speed: 0.3, scale: 1.5 },
            { x: 700, y: 60, speed: 0.4, scale: 0.8 }
        ];

        // --- ЛОГИКА ---
        function spawnParticles(x, y, color) {
            for (let i = 0; i < 10; i++) {
                particles.push({
                    x: x, y: y,
                    vx: (Math.random() - 0.5) * 6,
                    vy: (Math.random() - 0.5) * 6 - 2,
                    life: 1, color: color, size: Math.random() * 3 + 2
                });
            }
        }

        function update() {
            if (!isRunning) return;
            frameCount++;

            // 1. Движение игрока
            if (keys['ArrowLeft'] || keys['KeyA']) {
                player.vx = -player.speed;
                player.facing = -1;
            } else if (keys['ArrowRight'] || keys['KeyD']) {
                player.vx = player.speed;
                player.facing = 1;
            } else {
                player.vx *= 0.8; // Трение
            }

            // Прыжок
            if ((keys['Space'] || keys['ArrowUp'] || keys['KeyW']) && player.grounded) {
                player.vy = player.jumpPower;
                player.grounded = false;
                spawnParticles(player.x + player.w/2, player.y + player.h, '#fff');
            }

            // 2. Физика (Гравитация и перемещение)
            player.vy += player.gravity;
            player.x += player.vx;
            player.y += player.vy;

            // Ограничение по краям экрана
            if (player.x < 0) player.x = 0;
            if (player.x + player.w > canvas.width) player.x = canvas.width - player.w;

            // 3. Коллизия с платформами
            player.grounded = false;
            platforms.forEach(p => {
                // Проверка на пересечение по X и Y
                if (player.x + player.w > p.x && player.x < p.x + p.w &&
                    player.y + player.h > p.y && player.y < p.y + p.h) {
                    
                    // Если падаем вниз на платформу
                    if (player.vy > 0 && player.y + player.h - player.vy <= p.y + 5) {
                        player.y = p.y - player.h;
                        player.vy = 0;
                        player.grounded = true;
                    }
                    // Если бьемся головой об платформу снизу
                    else if (player.vy < 0 && player.y - player.vy >= p.y + p.h - 5) {
                        player.y = p.y + p.h;
                        player.vy = 0;
                    }
                }
            });

            // 4. Падение в озеро (смерть)
            if (player.x + player.w > lake.x && player.x < lake.x + lake.w && player.y + player.h > lake.y) {
                if (!player.isDead) {
                    player.isDead = true;
                    endGame();
                }
            }

            // 5. Взаимодействие с врагами (Грибочки)
            enemies.forEach(e => {
                if (!e.alive) return;

                // Патрулирование
                e.x += e.vx;
                if (e.x <= e.minX || e.x + e.w >= e.maxX) {
                    e.vx *= -1;
                }

                // Коллизия Марио и Гумбы
                if (player.x + player.w > e.x && player.x < e.x + e.w &&
                    player.y + player.h > e.y && player.y < e.y + e.h) {
                    
                    // Если Марио падает сверху (убивает гумбу)
                    if (player.vy > 0 && player.y + player.h - player.vy <= e.y + 10) {
                        e.alive = false;
                        player.vy = -8; // Отскок
                        score += 100;
                        scoreEl.textContent = 'Очки: ' + score;
                        spawnParticles(e.x + e.w/2, e.y + e.h/2, '#8b4513');
                    } 
                    // Если Марио врезается сбоку (умирает)
                    else if (!player.isDead) {
                        player.isDead = true;
                        endGame();
                    }
                }
            });

            // 6. Сбор монет
            coins.forEach(c => {
                if (!c.collected) {
                    const dx = (player.x + player.w/2) - c.x;
                    const dy = (player.y + player.h/2) - c.y;
                    if (Math.sqrt(dx*dx + dy*dy) < 25) {
                        c.collected = true;
                        score += 50;
                        scoreEl.textContent = 'Очки: ' + score;
                        spawnParticles(c.x, c.y, '#ffd700');
                    }
                }
            });

            // 7. Обновление частиц и облаков
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.x += p.vx; p.y += p.vy;
                p.vy += 0.2; // Гравитация частиц
                p.life -= 0.03;
                if (p.life <= 0) particles.splice(i, 1);
            }

            clouds.forEach(c => {
                c.x += c.speed;
                if (c.x > canvas.width + 100) c.x = -100;
            });
        }

        // --- ОТРИСОВКА ---
        function drawMario(x, y, w, h, facing, isDead) {
            ctx.save();
            ctx.translate(x + w/2, y + h/2);
            if (facing === -1) ctx.scale(-1, 1);
            if (isDead) ctx.rotate(Math.PI / 4); // Наклон при смерти

            // Тень
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath();
            ctx.ellipse(0, h/2, w/2, 4, 0, 0, Math.PI*2);
            ctx.fill();

            // Шапка (Красная)
            ctx.fillStyle = '#e53935';
            ctx.fillRect(-w/2, -h/2, w, h/3);
            ctx.fillRect(-w/2, -h/4, w/2, 4); // Козырек
            
            // Лицо (Телесное)
            ctx.fillStyle = '#ffccb0';
            ctx.fillRect(-w/2 + 4, -h/2 + h/3, w - 8, h/3);
            
            // Глаз
            ctx.fillStyle = '#000';
            ctx.fillRect(0, -h/2 + h/3 + 4, 3, 4);

            // Усы (Коричневые)
            ctx.fillStyle = '#5d4037';
            ctx.fillRect(-w/2 + 2, -h/2 + h/3 + 8, w - 4, 3);

            // Рубашка (Красная)
            ctx.fillStyle = '#e53935';
            ctx.fillRect(-w/2, 0, w, h/4);

            // Комбинезон (Синий)
            ctx.fillStyle = '#1e88e5';
            ctx.fillRect(-w/2 + 2, h/4, w - 4, h/2);

            // Пуговицы (Желтые)
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(-w/4, h/3, 3, 3);
            ctx.fillRect(w/4 - 3, h/3, 3, 3);

            // Ботинки (Коричневые)
            ctx.fillStyle = '#4e342e';
            ctx.fillRect(-w/2, h - h/4, w/2, h/4);
            ctx.fillRect(0, h - h/4, w/2, h/4);

            ctx.restore();
        }

        function drawGoomba(x, y, w, h, vx) {
            ctx.save();
            ctx.translate(x + w/2, y + h/2);
            // Анимация ходьбы (покачивание)
            const walkBob = Math.sin(frameCount * 0.2) * 2;
            if (vx > 0) ctx.scale(-1, 1); // Разворот

            // Тень
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.beginPath();
            ctx.ellipse(0, h/2, w/2, 3, 0, 0, Math.PI*2);
            ctx.fill();

            // Ножки
            ctx.fillStyle = '#f5b041';
            ctx.fillRect(-w/2 + 4, h/2 - 6 + walkBob, 8, 6);
            ctx.fillRect(w/2 - 12, h/2 - 6 - walkBob, 8, 6);

            // Тело (Светло-коричневое)
            ctx.fillStyle = '#d7b49e';
            ctx.beginPath();
            ctx.ellipse(0, 2, w/2 - 2, h/2 - 4, 0, 0, Math.PI);
            ctx.fill();

            // Шляпка гриба (Коричневая)
            ctx.fillStyle = '#8b4513';
            ctx.beginPath();
            ctx.ellipse(0, 0, w/2, h/2.5, 0, Math.PI, 0);
            ctx.fill();

            // Глаза (Злые)
            ctx.fillStyle = '#000';
            ctx.fillRect(-6, -2, 3, 5);
            ctx.fillRect(3, -2, 3, 5);
            // Брови
            ctx.fillStyle = '#fff';
            ctx.fillRect(-7, -4, 5, 2);
            ctx.fillRect(2, -4, 5, 2);

            ctx.restore();
        }

        function draw() {
            if (!isRunning) return;

            // 1. Фон (Небо)
            const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            skyGrad.addColorStop(0, '#4facfe');
            skyGrad.addColorStop(1, '#00f2fe');
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Солнце
            ctx.fillStyle = '#fff9c4';
            ctx.shadowColor = '#fff59d';
            ctx.shadowBlur = 30;
            ctx.beginPath();
            ctx.arc(700, 80, 40, 0, Math.PI*2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Облака
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            clouds.forEach(c => {
                ctx.save();
                ctx.translate(c.x, c.y);
                ctx.scale(c.scale, c.scale);
                ctx.beginPath();
                ctx.arc(0, 0, 20, 0, Math.PI*2);
                ctx.arc(25, -10, 25, 0, Math.PI*2);
                ctx.arc(50, 0, 20, 0, Math.PI*2);
                ctx.fill();
                ctx.restore();
            });

            // Холмы на фоне
            ctx.fillStyle = '#81c784';
            ctx.beginPath();
            ctx.arc(150, 400, 150, Math.PI, 0);
            ctx.arc(500, 400, 200, Math.PI, 0);
            ctx.fill();

            // 2. Озеро (Вода)
            const waterGrad = ctx.createLinearGradient(0, lake.y, 0, canvas.height);
            waterGrad.addColorStop(0, '#29b6f6');
            waterGrad.addColorStop(1, '#0277bd');
            ctx.fillStyle = waterGrad;
            ctx.fillRect(lake.x, lake.y, lake.w, lake.h);
            
            // Волны на воде
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 0; i < lake.w; i += 10) {
                const waveY = lake.y + Math.sin((frameCount * 0.05) + (i * 0.1)) * 3;
                if (i === 0) ctx.moveTo(lake.x + i, waveY);
                else ctx.lineTo(lake.x + i, waveY);
            }
            ctx.stroke();

            // 3. Платформы
            platforms.forEach(p => {
                // Земля (Трава + Земля)
                if (p.type === 'ground') {
                    ctx.fillStyle = '#8d6e63'; // Земля
                    ctx.fillRect(p.x, p.y, p.w, p.h);
                    ctx.fillStyle = '#4caf50'; // Трава
                    ctx.fillRect(p.x, p.y, p.w, 10);
                } 
                // Висячие блоки (Кирпичи)
                else {
                    ctx.fillStyle = '#d84315'; // Кирпич
                    ctx.fillRect(p.x, p.y, p.w, p.h);
                    ctx.strokeStyle = '#bf360c';
                    ctx.lineWidth = 2;
                    // Рисуем сетку кирпичей
                    for (let bx = p.x; bx < p.x + p.w; bx += 20) {
                        ctx.strokeRect(bx, p.y, 20, p.h);
                    }
                }
            });

            // 4. Монетки
            coins.forEach(c => {
                if (!c.collected) {
                    // Анимация вращения
                    const spin = Math.abs(Math.sin(frameCount * 0.1));
                    ctx.fillStyle = '#ffd700';
                    ctx.shadowColor = '#ffb300';
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    ctx.ellipse(c.x, c.y, c.r * spin, c.r, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                }
            });

            // 5. Враги (Гумбы)
            enemies.forEach(e => {
                if (e.alive) drawGoomba(e.x, e.y, e.w, e.h, e.vx);
            });

            // 6. Игрок (Марио)
            drawMario(player.x, player.y, player.w, player.h, player.facing, player.isDead);

            // 7. Частицы (Эффекты)
            particles.forEach(p => {
                ctx.globalAlpha = p.life;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            });
            ctx.globalAlpha = 1;
        }

        function endGame() {
            // Отправка рекорда
            if (email && score > 0) {
                fetch('/api/score', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, score, game: 'mario' })
                }).catch(err => console.error(err));
            }

            // Экран смерти
            setTimeout(() => {
                if (!isRunning) return;
                ctx.fillStyle = 'rgba(0,0,0,0.8)';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                
                ctx.fillStyle = '#ff4d4d';
                ctx.font = '40px "Russo One", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20);
                
                ctx.fillStyle = '#fff';
                ctx.font = '24px "Russo One", sans-serif';
                ctx.fillText('Счёт: ' + score, canvas.width / 2, canvas.height / 2 + 30);
                
                ctx.font = '16px "Segoe UI", sans-serif';
                ctx.fillText('Нажмите "В меню" чтобы выйти', canvas.width / 2, canvas.height / 2 + 70);
            }, 800); // Небольшая задержка, чтобы увидеть анимацию смерти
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
                scoreEl.textContent = 'Очки: 0';
            }
        };
    }
};