(function () {
  'use strict';
  const btnLeaderboard = document.getElementById('btn-leaderboard');
  const leaderboardModal = document.getElementById('leaderboard-modal');
  const leaderboardList = document.getElementById('leaderboard-list');
  const btnCloseLeaderboard = document.getElementById('btn-close-leaderboard');
  const menuOverlay = document.getElementById('menu-overlay');
  const app         = document.getElementById('app');
  const btnStart    = document.getElementById('btn-start');
  const btnExit     = document.getElementById('btn-exit');
  const soundToggle = document.getElementById('sound-toggle');
  const emailInput  = document.getElementById('email-input');

  let errorEl = document.createElement('div');
  errorEl.className = 'email-error';
  emailInput.parentNode.appendChild(errorEl);

  function showMainMenu() {
    menuOverlay.classList.remove('hidden');
    app.classList.add('hidden');
    syncSoundLabel();
  }

  function hideMainMenu() {
    menuOverlay.classList.add('hidden');
    app.classList.remove('hidden');
  }

  function syncSoundLabel() {
    if (!window.TetrisGame || !window.TetrisGame.getSoundState) return;
    const on = window.TetrisGame.getSoundState();
    soundToggle.textContent = on ? '🔊 Звук вкл' : '🔇 Звук выкл';
  }

  async function handleLogin() {
    const email = emailInput.value.trim();
    errorEl.style.display = 'none';

    if (!email || !email.includes('@')) {
      errorEl.textContent = 'Введите корректный Email';
      errorEl.style.display = 'block';
      return;
    }

    btnStart.textContent = '⏳ Загрузка...';
    btnStart.disabled = true;

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Ошибка');

      window.currentUserEmail = data.email;
      
      if (data.status === 'existing') {
        console.log(`С возвращением! Ваш рекорд: ${data.bestScore}`);
      } else {
        console.log(`Новый игрок зарегистрирован!`);
      }

      hideMainMenu();
      if (window.TetrisGame && window.TetrisGame.start) {
        window.TetrisGame.start();
      }

    } catch (err) {
      errorEl.textContent = 'Ошибка сервера. Вы запустили node server.js?';
      errorEl.style.display = 'block';
      console.error(err);
    } finally {
      btnStart.textContent = '🎮 Начать игру';
      btnStart.disabled = false;
    }
  }

  btnStart.addEventListener('click', handleLogin);
  
  emailInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleLogin();
  });

  btnExit.addEventListener('click', () => {
    window.close();
    setTimeout(() => {
      document.body.innerHTML = '<div class="goodbye"><h2>🎄 Спасибо за игру! 🎅</h2></div>';
    }, 150);
  });

  soundToggle.addEventListener('click', () => {
    if (window.TetrisGame && window.TetrisGame.toggleSound) {
      window.TetrisGame.toggleSound();
      syncSoundLabel();
    }
  });

  window.showMainMenu = showMainMenu;
  window.hideMainMenu = hideMainMenu;
    // Открытие рейтинга
  btnLeaderboard.addEventListener('click', async () => {
    leaderboardModal.classList.remove('hidden');
    leaderboardList.innerHTML = '<div style="padding: 20px;">Загрузка...</div>';

    try {
      const res = await fetch('/api/leaderboard');
      const data = await res.json();

      if (data.length === 0) {
        leaderboardList.innerHTML = '<div style="padding: 20px;">Пока нет рекордов</div>';
        return;
      }

      leaderboardList.innerHTML = data.map((user, index) => {
        const rank = index + 1;
        // Обрезаем длинный email для красоты
        const shortEmail = user.email.length > 20 ? user.email.substring(0, 18) + '...' : user.email;
        
        return `
          <div class="leaderboard-item rank-${rank}">
            <span class="email">${rank}. ${shortEmail}</span>
            <span class="score">${user.best_score}</span>
          </div>
        `;
      }).join('');

    } catch (e) {
      leaderboardList.innerHTML = '<div style="color: #ff4d4d; padding: 20px;">Ошибка загрузки</div>';
      console.error(e);
    }
  });

  // Закрытие рейтинга
  btnCloseLeaderboard.addEventListener('click', () => {
    leaderboardModal.classList.add('hidden');
  });

  // Закрытие по клику на темный фон
  leaderboardModal.addEventListener('click', (e) => {
    if (e.target === leaderboardModal) {
      leaderboardModal.classList.add('hidden');
    }
  });
  showMainMenu();
})();