window.TanksGame = {
    start: function(canvas, email) {
        const ctx = canvas.getContext('2d');
        canvas.width = 600;
        canvas.height = 600;
        
        let isRunning = true;
        let score = 0;
        const scoreEl = document.getElementById('game-score');
        
        // Состояние игрока
        const player = { x: 285, y: 520, w: 30, h: 40, speed: 5, color: '#4caf50', cooldown: 0 };
        let bullets = [];
        let enemies = [];
        let particles = [];
        let stars = [];
        let snow = [];
        let keys = {};

        // Создаем фон (звезды и снег)
        for(let i=0; i<50; i++) stars.push({ x: Math.random()*canvas.width, y: Math.random()*canvas.height, r: Math.random()*1.5, speed: Math.random()*1+0.5 });
        for(let i=0; i<100; i++) snow.push({ x: Math.random()*canvas.width, y: Math.random()*canvas.height, r: Math.random()*2+1, speed: Math.random()*2+1 });

        const handleKey = (e) => { 
            keys[e.code] = e.type === 'keydown'; 
            if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        };
        document.addEventListener('keydown', handleKey);
        document.addEventListener('keyup', handleKey);

        // Спавн врагов
        let enemySpawnTimer = setInterval(() => {
            if (!isRunning) return;
            enemies.push({ 
                x: Math.random() * (canvas.width - 40), 
                y: -40, 
                w: 30, 
                h: 40, 
                speed: 1.5 + (score / 500), // Ускоряются со временем
                color: '#f44336',
                hp: 1
            });
        }, 1200);

        function createExplosion(x, y, color) {
            for (let i = 0; i < 20; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = Math.random() * 4 + 1;
                particles.push({
                    x, y, 
                    vx: Math.cos(angle) * speed, 
                    vy: Math.sin(angle) * speed,
                    life: 1, color: color, size: Math.random() * 3 + 1
                });
            }
        }

        // Отрисовка танка
        function drawTank(x, y, color, isPlayer) {
            ctx.save();
            ctx.translate(x + 15, y + 20); // Центр танка
            
            // Гусеницы
            ctx.fillStyle = '#222';
            ctx.fillRect(-15, -18, 6, 36);
            ctx.fillRect(9, -18, 6, 36);
            
            // Корпус
            ctx.fillStyle = color;
            ctx.fillRect(-9, -15, 18, 30);
            
            // Башня
            ctx.fillStyle = isPlayer ? '#2e7d32' : '#b71c1c';
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI * 2);
            ctx.fill();
            
            // Ствол
            ctx.fillStyle = '#111';
            if (isPlayer) {
                ctx.fillRect(-2, -25, 4, 20); // Ствол вверх
            } else {
                ctx.fillRect(-2, 5, 4, 20);   // Ствол вниз
            }
            
            // Блик
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.beginPath();
            ctx.arc(-2, -2, 3, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.restore();
        }

        function update() {
            if (!isRunning) return;

            // Движение игрока
            if (keys['ArrowLeft'] && player.x > 0) player.x -= player.speed;
            if (keys['ArrowRight'] && player.x < canvas.width - player.w) player.x += player.speed;
            if (keys['ArrowUp'] && player.y > canvas.height / 2) player.y -= player.speed;
            if (keys['ArrowDown'] && player.y < canvas.height - player.h) player.y += player.speed;
            
            // Стрельба
            if (player.cooldown > 0) player.cooldown--;
            if (keys['Space'] && player.cooldown <= 0) {
                bullets.push({ x: player.x + 13, y: player.y - 10, speed: 10, color: '#ffd700' });
                player.cooldown = 15; // Задержка
            }

            // Пули
            bullets.forEach((b, i) => {
                b.y -= b.speed;
                if (b.y < 0) bullets.splice(i, 1);
            });

            // Враги
            enemies.forEach((e, i) => {
                e.y += e.speed;
                
                // Коллизия пуля-враг
                bullets.forEach((b, bi) => {
                    if (b.x > e.x && b.x < e.x + e.w && b.y > e.y && b.y < e.y + e.h) {
                        enemies.splice(i, 1);
                        bullets.splice(bi, 1);
                        score += 10;
                        scoreEl.textContent = 'Очки: ' + score;
                        createExplosion(e.x + 15, e.y + 20, '#f44336');
                    }
                });

                // Коллизия враг-игрок (или дошел до низа)
                if (e.y + e.h > player.y && e.x + e.w > player.x && e.x < player.x + player.w) {
                    isRunning = false;
                    createExplosion(player.x + 15, player.y + 20, '#4caf50');
                    endGame();
                }
                if (e.y > canvas.height) {
                    isRunning = false;
                    endGame();
                }
            });

            // Частицы
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.x += p.vx; p.y += p.vy;
                p.life -= 0.02;
                if (p.life <= 0) particles.splice(i, 1);
            }

            // Анимация фона
            stars.forEach(s => { s.y += s.speed; if(s.y > canvas.height) s.y = 0; });
            snow.forEach(s => { s.y += s.speed; s.x += Math.sin(s.y/50); if(s.y > canvas.height) { s.y = 0; s.x = Math.random()*canvas.width; } });
        }

        function draw() {
            if (!isRunning) return;
            
            // Фон (Ночное небо)
            const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
            grad.addColorStop(0, '#0a1128');
            grad.addColorStop(1, '#1c2a4a');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Снег и звезды
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            stars.forEach(s => { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI*2); ctx.fill(); });
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            snow.forEach(s => { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI*2); ctx.fill(); });

            // Земля (Сугробы внизу)
            ctx.fillStyle = '#e0eaff';
            ctx.beginPath();
            ctx.moveTo(0, canvas.height);
            for(let x=0; x<=canvas.width; x+=50) {
                ctx.lineTo(x, canvas.height - 20 + Math.sin(x*0.05)*10);
            }
            ctx.lineTo(canvas.width, canvas.height);
            ctx.fill();

            // Игрок
            drawTank(player.x, player.y, player.color, true);

            // Враги
            enemies.forEach(e => drawTank(e.x, e.y, e.color, false));

            // Пули
            bullets.forEach(b => {
                ctx.fillStyle = b.color;
                ctx.shadowColor = '#ffd700';
                ctx.shadowBlur = 10;
                ctx.fillRect(b.x, b.y, 4, 12);
                ctx.shadowBlur = 0;
            });

            // Частицы (взрывы)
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
            clearInterval(enemySpawnTimer);
            
            // Отправляем рекорд
            if (email) {
                fetch('/api/score', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, score, game: 'tanks' })
                }).catch(err => console.error(err));
            }

            // Показываем Game Over на канвасе
            ctx.fillStyle = 'rgba(0,0,0,0.8)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ff4d4d';
            ctx.font = '40px "Russo One", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('ТАНК УНИЧТОЖЕН', canvas.width / 2, canvas.height / 2 - 20);
            ctx.fillStyle = '#fff';
            ctx.font = '24px "Russo One", sans-serif';
            ctx.fillText('Ваш счёт: ' + score, canvas.width / 2, canvas.height / 2 + 30);
            ctx.font = '16px "Segoe UI", sans-serif';
            ctx.fillText('Нажмите "В меню" чтобы выйти', canvas.width / 2, canvas.height / 2 + 70);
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
                clearInterval(enemySpawnTimer);
                document.removeEventListener('keydown', handleKey);
                document.removeEventListener('keyup', handleKey);
                scoreEl.textContent = 'Очки: 0';
            }
        };
    }
};