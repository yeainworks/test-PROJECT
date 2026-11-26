const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
// Раздаем статические файлы (HTML, CSS, JS) из текущей папки
app.use(express.static(__dirname));

// Создаем/подключаем базу данных
const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) console.error('Ошибка БД:', err.message);
    else console.log('База данных SQLite подключена.');
});

// Таблица пользователей
db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    best_score INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// Вход / Регистрация
app.post('/api/login', (req, res) => {
    const { email } = req.body;
    if (!email || !email.includes('@')) return res.status(400).json({ error: 'Некорректный email' });

    db.get(`SELECT * FROM users WHERE email = ?`, [email], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row) {
            res.json({ status: 'existing', email: row.email, bestScore: row.best_score });
        } else {
            db.run(`INSERT INTO users (email) VALUES (?)`, [email], function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ status: 'new', email: email, bestScore: 0 });
            });
        }
    });
});

// Сохранение рекорда
app.post('/api/score', (req, res) => {
    const { email, score } = req.body;
    if (!email || score === undefined) return res.status(400).json({ error: 'Нет данных' });

    db.run(`UPDATE users SET best_score = ? WHERE email = ? AND best_score < ?`, 
        [score, email, score], function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});
// Получение топ-10 игроков
app.get('/api/leaderboard', (req, res) => {
    // Выбираем 10 лучших, сортируем по убыванию счета
    db.all(`SELECT email, best_score FROM users ORDER BY best_score DESC LIMIT 10`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.listen(PORT, () => {
    console.log(`✅ Сервер запущен! Откройте: http://localhost:${PORT}`);
});