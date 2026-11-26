const app = (function() {
    let currentUserEmail = null;
    let selectedGame = null;
    let activeGameInstance = null;

    const screens = {
        games: document.getElementById('screen-games'),
        auth: document.getElementById('screen-auth'),
        menu: document.getElementById('screen-menu'),
        game: document.getElementById('screen-game')
    };

    function showScreen(screenName) {
        Object.values(screens).forEach(s => s.classList.add('hidden'));
        if (screens[screenName]) screens[screenName].classList.remove('hidden');
    }

    function selectGame(gameName) {
        selectedGame = gameName;
        showScreen('auth');
        const titles = { 'tetris': '🧱 Тетрис', 'tanks': '🚜 Танчики', 'mario': '🍄 Супер Марио' };
        document.getElementById('game-menu-title').textContent = titles[gameName];
    }

    document.getElementById('btn-login').addEventListener('click', async () => {
        const email = document.getElementById('email-input').value.trim();
        const errEl = document.getElementById('email-error');
        errEl.style.display = 'none';

        if (!email || !email.includes('@')) {
            errEl.textContent = 'Введите корректный Email';
            errEl.style.display = 'block';
            return;
        }

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error);
            
            currentUserEmail = data.email;
            document.getElementById('user-email-display').textContent = currentUserEmail;
            showScreen('menu');
        } catch (err) {
            errEl.textContent = 'Ошибка сервера';
            errEl.style.display = 'block';
        }
    });

    document.getElementById('btn-play').addEventListener('click', () => {
        showScreen('game');
        const canvas = document.getElementById('game-canvas');
        document.getElementById('game-score').textContent = 'Очки: 0';

        if (activeGameInstance && activeGameInstance.stop) activeGameInstance.stop();

        // Передаем selectedGame в игры, чтобы они знали, куда сохранять очки
        if (selectedGame === 'tetris') {
            activeGameInstance = window.TetrisGame.start(canvas, currentUserEmail);
        } else if (selectedGame === 'tanks') {
            activeGameInstance = window.TanksGame.start(canvas, currentUserEmail);
        } else if (selectedGame === 'mario') {
            activeGameInstance = window.MarioGame.start(canvas, currentUserEmail);
        }
    });

    function stopGame() {
        if (activeGameInstance && activeGameInstance.stop) activeGameInstance.stop();
        activeGameInstance = null;
        showScreen('menu');
    }

    document.getElementById('btn-logout').addEventListener('click', () => {
        currentUserEmail = null;
        activeGameInstance = null;
        document.getElementById('email-input').value = '';
        showScreen('games');
    });

    document.getElementById('btn-back-games').addEventListener('click', () => showScreen('games'));

    // РЕЙТИНГ: теперь зависит от выбранной игры
    document.getElementById('btn-leaderboard').addEventListener('click', async () => {
        document.getElementById('leaderboard-modal').classList.remove('hidden');
        const list = document.getElementById('leaderboard-list');
        list.innerHTML = 'Загрузка...';

        const titles = { 'tetris': '🧱 Тетрис', 'tanks': '🚜 Танчики', 'mario': '🍄 Марио' };
        document.querySelector('#leaderboard-modal .menu-title').textContent = `🏆 Рейтинг: ${titles[selectedGame]}`;

        try {
            const res = await fetch(`/api/leaderboard?game=${selectedGame}`);
            const data = await res.json();
            
            if (data.length === 0) {
                list.innerHTML = '<div style="padding: 20px;">Пока нет рекордов в этой игре</div>';
                return;
            }

            list.innerHTML = data.map((user, i) => {
                const rank = i + 1;
                const shortEmail = user.email.length > 20 ? user.email.substring(0, 18) + '...' : user.email;
                return `
                    <div class="leaderboard-item rank-${rank}">
                        <span class="email">${rank}. ${shortEmail}</span>
                        <span class="score">${user.best_score}</span>
                    </div>
                `;
            }).join('');
        } catch (e) {
            list.innerHTML = '<div style="color: red; padding: 20px;">Ошибка загрузки</div>';
        }
    });

    return { selectGame, showScreen, stopGame };
})();