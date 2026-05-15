const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' }
});

const VALID_STATUSES = ['pending', 'active', 'paused', 'cancelled'];

router.post('/login', loginLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required.'),
  body('password').isLength({ min: 1 }).withMessage('Password required.')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { email, password } = req.body;

    const [recentAttempts] = await pool.query(
      'SELECT COUNT(*) as count FROM login_attempts WHERE email = ? AND attempted_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)',
      [email]
    );

    if (recentAttempts[0].count >= 10) {
      return res.status(429).json({ error: 'Account locked. Try again later.' });
    }

    const [admins] = await pool.query('SELECT * FROM admins WHERE email = ?', [email]);
    if (admins.length === 0) {
      await pool.query('INSERT INTO login_attempts (email) VALUES (?)', [email]);
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const admin = admins[0];
    const valid = await bcrypt.compare(password, admin.password);
    if (!valid) {
      await pool.query('INSERT INTO login_attempts (email) VALUES (?)', [email]);
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    await pool.query('DELETE FROM login_attempts WHERE email = ?', [email]);

    const token = jwt.sign(
      { id: admin.id, email: admin.email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.cookie('adminToken', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000
    });

    res.json({ token, email: admin.email });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('adminToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  });
  res.json({ success: true });
});

router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const [activeSubs] = await pool.query(
      "SELECT COUNT(*) as count FROM subscriptions WHERE status = 'active'"
    );
    const [pendingSubs] = await pool.query(
      "SELECT COUNT(*) as count FROM subscriptions WHERE status = 'pending'"
    );
    const [totalRevenue] = await pool.query(
      "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'completed'"
    );
    const [recentContacts] = await pool.query(
      'SELECT * FROM contacts ORDER BY created_at DESC LIMIT 5'
    );

    res.json({
      activeSubscriptions: activeSubs[0].count,
      pendingSubscriptions: pendingSubs[0].count,
      totalRevenue: totalRevenue[0].total,
      recentContacts
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.get('/subscriptions', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM subscriptions ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.error('List subscriptions error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.get('/contacts', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM contacts ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.error('List contacts error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.get('/payments', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, s.gym_name, s.contact_name
       FROM payments p
       JOIN subscriptions s ON p.subscription_id = s.id
       ORDER BY p.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('List payments error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.put('/subscriptions/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status } = req.body;

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Use: pending, active, paused, cancelled.' });
    }

    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ error: 'Invalid subscription ID.' });
    }

    await pool.query('UPDATE subscriptions SET status = ? WHERE id = ?', [status, id]);
    res.json({ success: true, message: `Subscription status updated to ${status}.` });
  } catch (err) {
    console.error('Update status error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
