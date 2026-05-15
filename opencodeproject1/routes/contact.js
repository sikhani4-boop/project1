const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');

router.post('/', [
  body('gymName').trim().isLength({ min: 1, max: 255 }).escape().withMessage('Gym name is required.'),
  body('contactName').trim().isLength({ min: 1, max: 255 }).escape().withMessage('Contact name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 50 }).escape(),
  body('message').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }).escape()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { gymName, contactName, email, phone, message } = req.body;

    const [result] = await pool.query(
      'INSERT INTO contacts (gym_name, contact_name, email, phone, message) VALUES (?, ?, ?, ?, ?)',
      [gymName, contactName, email, phone || null, message || null]
    );

    res.status(201).json({
      success: true,
      message: 'Thank you! We\'ll get back to you shortly.',
      contactId: result.insertId
    });
  } catch (err) {
    console.error('Contact error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
