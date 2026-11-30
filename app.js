const app = (function() {
    // Переменные состояния
    let currentUserEmail = null;
    let selectedGame = null;
    let activeGameInstance = null;

    // Элементы экранов
    const screens = {
        games: document.getElementById('screen-games'),
        auth: document.getElementById('screen-auth'),
        menu: document.getElementById('screen-menu'),
        game: document.getElementById('screen-game')
    };

    // Кнопка рестарта в интерфейсе игры
    const btnRestart = document.getElementById('btn-restart');

    // Функция переключения экранов
    function showScreen(screenName) {
        // Скрываем все экраны
        Object.values(screens).forEach(s => {
            if (s) s.classList.add('hidden');
        });
        
        // Показываем нужный
        if (screens[screenName]) {
            screens[screenName].classList.remove('hidden');
        }

        // Если мы ушли с экрана игры — скрываем кнопку "Заново"
        if (screenName !== 'game' && btnRestart) {
            btnRestart.style.display = 'none';
        }
    }

    // 1. Выбор игры из главного меню
    function selectGame(gameName) {
        selectedGame = gameName;
        showScreen('auth'); // Перекидываем на авторизацию
        
        // Красивые заголовки для меню
        const titles = {
            'tetris': '🧱 Тетрис',
            'tanks': '🚜 Танчики',
            'mario': '🍄 Супер Марио'
        };
        document.getElementById('game-menu-title').textContent = titles[gameName] || '🎮 Игра';
    }

    // 2. Авторизация (Вход / Регистрация)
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
            // Отправляем запрос на сервер
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });
            const data = await response.json();
            
            if (!response.ok) throw new Error(data.error || 'Ошибка сервера');

            // Успешный вход
            currentUserEmail = data.email;
            document.getElementById('user-email-display').textContent = currentUserEmail;
            showScreen('menu'); // Перекидываем в меню игры

        } catch (err) {
            errEl.textContent = 'Сервер недоступен. Запущен ли Node.js?';
            errEl.style.display = 'block';
            console.error(err);
        }
    });

    // 3. Нажатие на кнопку "Играть" (а также перезапуск через кнопку Рестарт)
    document.getElementById('btn-play').addEventListener('click', () => {
        showScreen('game'); // Показываем экран с игрой
        
        const canvas = document.getElementById('game-canvas');
        const scoreEl = document.getElementById('game-score');
        if (scoreEl) scoreEl.textContent = 'Очки: 0'; // Сбрасываем счет в интерфейсе

        // Скрываем кнопку рестарта при новом запуске игры
        if (btnRestart) btnRestart.style.display = 'none';

        // Если вдруг старая игра еще работает — останавливаем её
        if (activeGameInstance && activeGameInstance.stop) {
            activeGameInstance.stop();
        }

        // Запускаем нужную игру, передавая ей canvas и email
        try {
            if (selectedGame === 'tetris') {
                activeGameInstance = window.TetrisGame.start(canvas, currentUserEmail);
            } else if (selectedGame === 'tanks') {
                activeGameInstance = window.TanksGame.start(canvas, currentUserEmail);
            } else if (selectedGame === 'mario') {
                activeGameInstance = window.MarioGame.start(canvas, currentUserEmail);
            }
        } catch (e) {
            console.error("Ошибка при запуске игры:", e);
            alert("Не удалось запустить игру. Проверьте консоль (F12).");
        }
    });

    // Обработчик кнопки "Рестарт" (находится на экране игры)
    if (btnRestart) {
        btnRestart.addEventListener('click', () => {
            // Имитируем нажатие на кнопку "Играть", чтобы запустить игру заново
            document.getElementById('btn-play').click();
        });
    }

    // 4. Остановка игры (Кнопка "В меню" в интерфейсе игры)
    function stopGame() {
        if (activeGameInstance && activeGameInstance.stop) {
            activeGameInstance.stop(); // Вызываем метод stop, который есть в каждой игре
        }
        activeGameInstance = null;
        showScreen('menu'); // Возвращаем в меню игры
    }

    // 5. Выход из аккаунта
    document.getElementById('btn-logout').addEventListener('click', () => {
        currentUserEmail = null;
        activeGameInstance = null;
        document.getElementById('email-input').value = ''; // Очищаем поле ввода
        showScreen('games'); // Возвращаем на выбор игр
    });

    // 6. Кнопка "Назад к выбору игр" в меню игры
    document.getElementById('btn-back-games').addEventListener('click', () => {
        showScreen('games');
    });

    // 7. Таблица лидеров
    document.getElementById('btn-leaderboard').addEventListener('click', async () => {
        document.getElementById('leaderboard-modal').classList.remove('hidden');
        const list = document.getElementById('leaderboard-list');
        list.innerHTML = '<div style="padding: 20px;">Загрузка...</div>';

        // Меняем заголовок рейтинга в зависимости от игры
        const titles = { 'tetris': '🧱 Тетрис', 'tanks': '🚜 Танчики', 'mario': '🍄 Марио' };
        document.querySelector('#leaderboard-modal .menu-title').textContent = `🏆 Рейтинг: ${titles[selectedGame] || 'Игры'}`;

        try {
            const res = await fetch(`/api/leaderboard?game=${selectedGame}`);
            const data = await res.json();
            
            if (data.length === 0) {
                list.innerHTML = '<div style="padding: 20px;">Пока нет рекордов в этой игре</div>';
                return;
            }

            // Формируем список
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
            console.error(e);
        }
    });

    // Экспортируем методы, чтобы они были доступны из HTML (onclick)
    return {
        selectGame: selectGame,
        showScreen: showScreen,
        stopGame: stopGame
    };
})();