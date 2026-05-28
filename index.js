const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');
const sqlite3 = require('sqlite3').verbose();

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

if (!fs.existsSync('./uploads')) {
  fs.mkdirSync('./uploads');
}

const upload = multer({ dest: 'uploads/' });

const db = new sqlite3.Database('temple.db');

db.run(`
  CREATE TABLE IF NOT EXISTS donations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    amount REAL NOT NULL,
    payment_mode TEXT NOT NULL,
    screenshot TEXT,
    created_at TEXT
  )
`);

app.post('/donations', upload.single('screenshot'), (req, res) => {
  const { name, phone, amount, payment_mode } = req.body;
  const screenshot = req.file ? req.file.filename : null;

  db.run(
    `INSERT INTO donations (name, phone, amount, payment_mode, screenshot, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name, phone, Number(amount), payment_mode, screenshot, new Date().toISOString()],
    function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ success: false, error: err.message });
      }
      res.json({ success: true });
    }
  );
});

app.get('/total', (req, res) => {
  db.get(`SELECT SUM(amount) as total FROM donations`, (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ total: row.total || 0 });
  });
});

app.get('/donations', (req, res) => {
  db.all(`SELECT * FROM donations ORDER BY id DESC`, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/export-excel', (req, res) => {
  db.all(`SELECT * FROM donations ORDER BY id DESC`, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Donations');

    const file = path.join(__dirname, 'donations.xlsx');
    XLSX.writeFile(workbook, file);
    res.download(file);
  });
});

app.listen(3000, () => {
  console.log('Backend running on http://localhost:3000');
});
