const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Ensure uploads directory exists
const fs = require('fs');
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// ================= VEHICLES API =================
app.get('/api/vehicles', (req, res) => {
  db.all('SELECT * FROM vehicles', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/vehicles', upload.single('image'), (req, res) => {
  const { name, plate, type, status } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : null;

  db.run(
    'INSERT INTO vehicles (name, plate, type, status, image) VALUES (?, ?, ?, ?, ?)',
    [name, plate, type, status, image],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID });
    }
  );
});

app.put('/api/vehicles/:id', upload.single('image'), (req, res) => {
  const { id } = req.params;
  const { name, plate, type, status } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : req.body.image;

  db.run(
    'UPDATE vehicles SET name = ?, plate = ?, type = ?, status = ?, image = ? WHERE id = ?',
    [name, plate, type, status, image, id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ changes: this.changes });
    }
  );
});

app.delete('/api/vehicles/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM vehicles WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ changes: this.changes });
  });
});

// ================= DRIVERS API =================
app.get('/api/drivers', (req, res) => {
  db.all('SELECT * FROM drivers', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/drivers', (req, res) => {
  const { name, license, vehicle } = req.body;
  db.run(
    'INSERT INTO drivers (name, license, vehicle) VALUES (?, ?, ?)',
    [name, license, vehicle],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID });
    }
  );
});

app.put('/api/drivers/:id', (req, res) => {
  const { id } = req.params;
  const { name, license, vehicle } = req.body;
  db.run(
    'UPDATE drivers SET name = ?, license = ?, vehicle = ? WHERE id = ?',
    [name, license, vehicle, id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ changes: this.changes });
    }
  );
});

app.delete('/api/drivers/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM drivers WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ changes: this.changes });
  });
});

// ================= INSURANCE API =================
app.get('/api/insurance', (req, res) => {
  db.all('SELECT * FROM insurance', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    // Normalize dates to ISO strings and ensure numbers
    const normalized = rows.map(row => ({
      ...row,
      expiry: row.expiry ? new Date(row.expiry).toISOString() : null
    }));
    res.json(normalized);
  });
});

app.post('/api/insurance', (req, res) => {
  const { policy, vehicle, expiry } = req.body;
  db.run(
    'INSERT INTO insurance (policy, vehicle, expiry) VALUES (?, ?, ?)',
    [policy, vehicle, expiry],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID });
    }
  );
});

app.put('/api/insurance/:id', (req, res) => {
  const { id } = req.params;
  const { policy, vehicle, expiry } = req.body;
  db.run(
    'UPDATE insurance SET policy = ?, vehicle = ?, expiry = ? WHERE id = ?',
    [policy, vehicle, expiry, id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ changes: this.changes });
    }
  );
});

app.delete('/api/insurance/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM insurance WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ changes: this.changes });
  });
});

// ================= MAINTENANCE API =================
app.get('/api/maintenance', (req, res) => {
  db.all('SELECT * FROM maintenance', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    // Normalize dates to ISO strings and ensure numbers
    const normalized = rows.map(row => ({
      ...row,
      date: row.date ? new Date(row.date).toISOString() : null,
      cost: parseFloat(row.cost) || 0
    }));
    res.json(normalized);
  });
});

app.post('/api/maintenance', (req, res) => {
  const { vehicle, type, date, cost } = req.body;
  db.run(
    'INSERT INTO maintenance (vehicle, type, date, cost) VALUES (?, ?, ?, ?)',
    [vehicle, type, date, cost],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID });
    }
  );
});

app.put('/api/maintenance/:id', (req, res) => {
  const { id } = req.params;
  const { vehicle, type, date, cost } = req.body;
  db.run(
    'UPDATE maintenance SET vehicle = ?, type = ?, date = ?, cost = ? WHERE id = ?',
    [vehicle, type, date, cost, id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ changes: this.changes });
    }
  );
});

app.delete('/api/maintenance/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM maintenance WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ changes: this.changes });
  });
});

// ================= FUEL LOGS API =================
app.get('/api/fuel', (req, res) => {
  db.all('SELECT * FROM fuel_logs', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    // Normalize dates to ISO strings and ensure numbers
    const normalized = rows.map(row => ({
      ...row,
      date: row.date ? new Date(row.date).toISOString() : null,
      amount: parseFloat(row.amount) || 0,
      cost: parseFloat(row.cost) || 0
    }));
    res.json(normalized);
  });
});

app.post('/api/fuel', (req, res) => {
  const { vehicle, date, amount, cost } = req.body;
  db.run(
    'INSERT INTO fuel_logs (vehicle, date, amount, cost) VALUES (?, ?, ?, ?)',
    [vehicle, date, amount, cost],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID });
    }
  );
});

app.put('/api/fuel/:id', (req, res) => {
  const { id } = req.params;
  const { vehicle, date, amount, cost } = req.body;
  db.run(
    'UPDATE fuel_logs SET vehicle = ?, date = ?, amount = ?, cost = ? WHERE id = ?',
    [vehicle, date, amount, cost, id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ changes: this.changes });
    }
  );
});

app.delete('/api/fuel/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM fuel_logs WHERE id = ?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ changes: this.changes });
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});