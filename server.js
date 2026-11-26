const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) console.error('Ошибка БД:', err.message);
    else console.log('База данных SQLite подключена.');
});

// Создаем таблицу, если её нет
db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    best_score INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// ДОБАВЛЯЕМ НОВЫЕ КОЛОНКИ ДЛЯ ИГР (если их еще нет)
db.run(`ALTER TABLE users ADD COLUMN tetris_score INTEGER DEFAULT 0`, (err) => {});
db.run(`ALTER TABLE users ADD COLUMN tanks_score INTEGER DEFAULT 0`, (err) => {});
db.run(`ALTER TABLE users ADD COLUMN mario_score INTEGER DEFAULT 0`, (err) => {});

// Вход / Регистрация
app.post('/api/login', (req, res) => {
    const { email } = req.body;
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Некорректный email' });

    db.get(`SELECT * FROM users WHERE email = ?`, [email], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row) {
            res.json({ status: 'existing', email: row.email });
        } else {
            db.run(`INSERT INTO users (email) VALUES (?)`, [email], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ status: 'new', email: email });
            });
        }
    });
});

// Сохранение рекорда (теперь зависит от игры)
app.post('/api/score', (req, res) => {
    const { email, score, game } = req.body;
    if (!email || score === undefined || !game) return res.status(400).json({ error: 'Нет данных' });

    // Определяем, в какую колонку сохранять
    let column = 'tetris_score';
    if (game === 'tanks') column = 'tanks_score';
    if (game === 'mario') column = 'mario_score';

    // Обновляем счет, только если новый больше текущего
    db.run(`UPDATE users SET ${column} = ? WHERE email = ? AND ${column} < ?`, 
        [score, email, score], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// Получение топ-10 игроков для КОНКРЕТНОЙ игры
app.get('/api/leaderboard', (req, res) => {
    const game = req.query.game || 'tetris'; // По умолчанию тетрис
    
    let column = 'tetris_score';
    if (game === 'tanks') column = 'tanks_score';
    if (game === 'mario') column = 'mario_score';

    db.all(`SELECT email, ${column} as best_score FROM users WHERE ${column} > 0 ORDER BY ${column} DESC LIMIT 10`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.listen(PORT, () => {
    console.log(`✅ Сервер запущен! Откройте: http://localhost:${PORT}`);
});