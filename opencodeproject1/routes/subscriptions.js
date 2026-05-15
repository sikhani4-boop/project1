const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const pool = require('../config/db');

const SETUP_FEE = 1100.00;
const MONTHLY_FEE = 800.00;

router.post('/', [
  body('contactId').isInt({ min: 1 }).withMessage('Valid contactId required.'),
  body('gymName').trim().isLength({ min: 1, max: 255 }).escape().withMessage('Gym name required.'),
  body('contactName').trim().isLength({ min: 1, max: 255 }).escape().withMessage('Contact name required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required.'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 50 }).escape()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { contactId, gymName, contactName, email, phone } = req.body;

    const [contact] = await pool.query('SELECT id FROM contacts WHERE id = ?', [contactId]);
    if (contact.length === 0) {
      return res.status(404).json({ error: 'Contact not found.' });
    }

    const [result] = await pool.query(
      `INSERT INTO subscriptions (contact_id, gym_name, contact_name, email, phone, setup_fee, monthly_fee, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [contactId, gymName, contactName, email, phone || null, SETUP_FEE, MONTHLY_FEE]
    );

    res.status(201).json({
      success: true,
      subscriptionId: result.insertId,
      setupFee: SETUP_FEE,
      monthlyFee: MONTHLY_FEE,
      message: 'Subscription created. Please proceed with setup fee payment.'
    });
  } catch (err) {
    console.error('Subscription error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.get('/:id', [
  param('id').isInt({ min: 1 }).withMessage('Invalid subscription ID.')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const [rows] = await pool.query(
      'SELECT id, setup_fee, monthly_fee, status, setup_paid, created_at FROM subscriptions WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('Get subscription error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
