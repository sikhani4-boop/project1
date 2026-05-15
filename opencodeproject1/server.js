require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const pool = require('./config/db');

const app = express();

const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false
}));

app.use(cors({
  origin: corsOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(cookieParser());
app.use(express.json({ limit: '10kb' }));
app.use(morgan('combined'));

app.enable('trust proxy');

app.use((req, res, next) => {
  if (req.headers['x-forwarded-proto'] === 'http' || !req.secure) {
    if (process.env.NODE_ENV === 'production' && req.headers['x-forwarded-proto']) {
      return res.redirect(301, `https://${req.headers.host}${req.url}`);
    }
  }
  next();
});

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Try again later.' }
});
app.use(globalLimiter);

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/contact', require('./routes/contact'));
app.use('/api/subscriptions', require('./routes/subscriptions'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/admin', require('./routes/admin'));

app.get('/api/pricing', (req, res) => {
  res.json({
    setupFee: 1100,
    monthlyFee: 800,
    currency: 'USD',
    description: 'Voice Agent Automation for Gyms'
  });
});

async function initDatabase() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS contacts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        gym_name VARCHAR(255) NOT NULL,
        contact_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        message TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        contact_id INT NOT NULL,
        gym_name VARCHAR(255) NOT NULL,
        contact_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        setup_fee DECIMAL(10,2) NOT NULL DEFAULT 1100.00,
        monthly_fee DECIMAL(10,2) NOT NULL DEFAULT 800.00,
        status ENUM('pending','active','paused','cancelled') DEFAULT 'pending',
        setup_paid TINYINT(1) DEFAULT 0,
        last_invoice_at DATE NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        subscription_id INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        payment_type ENUM('setup','monthly') NOT NULL,
        method ENUM('bank_transfer','crypto') NOT NULL,
        status ENUM('pending','completed','failed') DEFAULT 'pending',
        transaction_ref VARCHAR(255),
        notes TEXT,
        paid_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS login_attempts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const adminEmail = process.env.ADMIN_EMAIL || 'admin@youragency.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'changeme123';

    if (adminPassword === 'changeme123') {
      console.warn('WARNING: Default admin password in use. Change it in .env immediately.');
    }

    const [existing] = await pool.query('SELECT * FROM admins WHERE email = ?', [adminEmail]);
    if (existing.length === 0) {
      const hashed = await bcrypt.hash(adminPassword, 10);
      await pool.query('INSERT INTO admins (email, password) VALUES (?, ?)', [adminEmail, hashed]);
      console.log(`Admin created: ${adminEmail}`);
    }

    console.log('Database initialized successfully.');
  } catch (err) {
    console.error('Database init error:', err);
    process.exit(1);
  }
}

const PORT = process.env.PORT || 3000;

initDatabase().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
});
