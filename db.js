const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Create database path
const dbPath = path.join(__dirname, 'fleet.db');

// Create database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
  }
});

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON;');

// Create tables
db.serialize(() => {
  // Vehicles table
  db.run(`
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      plate TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      image TEXT
    )
  `);

  // Drivers table
  db.run(`
    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      license TEXT UNIQUE NOT NULL,
      vehicle TEXT,
      FOREIGN KEY (vehicle) REFERENCES vehicles(plate)
    )
  `);

  // Insurance table
  db.run(`
    CREATE TABLE IF NOT EXISTS insurance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      policy TEXT UNIQUE NOT NULL,
      vehicle TEXT NOT NULL,
      expiry TEXT,
      FOREIGN KEY (vehicle) REFERENCES vehicles(plate)
    )
  `);

  // Maintenance table
  db.run(`
    CREATE TABLE IF NOT EXISTS maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      cost REAL NOT NULL,
      FOREIGN KEY (vehicle) REFERENCES vehicles(plate)
    )
  `);

  // Fuel logs table
  db.run(`
    CREATE TABLE IF NOT EXISTS fuel_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle TEXT NOT NULL,
      date TEXT NOT NULL,
      amount REAL NOT NULL,
      cost REAL NOT NULL,
      FOREIGN KEY (vehicle) REFERENCES vehicles(plate)
    )
  `);

  // Create indexes for better performance
  db.run(`CREATE INDEX IF NOT EXISTS idx_vehicle_plate ON vehicles(plate);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_insurance_expiry ON insurance(expiry);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_fuel_date ON fuel_logs(date);`);

  console.log('Database tables and indexes created successfully.');
});

module.exports = db;