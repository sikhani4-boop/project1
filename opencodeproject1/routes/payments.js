const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const VALID_PAYMENT_TYPES = ['setup', 'monthly'];
const VALID_METHODS = ['bank_transfer', 'crypto'];

router.post('/bank-report', authenticateToken, [
  body('subscriptionId').isInt({ min: 1 }).withMessage('Valid subscriptionId required.'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Valid amount required.'),
  body('paymentType').isIn(VALID_PAYMENT_TYPES).withMessage('paymentType must be setup or monthly.'),
  body('transactionRef').optional({ values: 'falsy' }).trim().isLength({ max: 255 }).escape(),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }).escape()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { subscriptionId, amount, paymentType, transactionRef, notes } = req.body;

    const [subscription] = await pool.query('SELECT * FROM subscriptions WHERE id = ?', [subscriptionId]);
    if (subscription.length === 0) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    const expectedAmount = paymentType === 'setup'
      ? parseFloat(subscription[0].setup_fee)
      : parseFloat(subscription[0].monthly_fee);

    if (Math.abs(parseFloat(amount) - expectedAmount) > 0.01) {
      return res.status(400).json({
        error: `Amount must be exactly $${expectedAmount.toFixed(2)} for ${paymentType} payment.`
      });
    }

    if (paymentType === 'setup' && subscription[0].setup_paid) {
      return res.status(400).json({ error: 'Setup fee already paid.' });
    }

    const [result] = await pool.query(
      `INSERT INTO payments (subscription_id, amount, payment_type, method, status, transaction_ref, notes)
       VALUES (?, ?, ?, 'bank_transfer', 'pending', ?, ?)`,
      [subscriptionId, amount, paymentType, transactionRef || null, notes || null]
    );

    res.status(201).json({
      success: true,
      paymentId: result.insertId,
      message: 'Bank transfer reported. We will confirm once the payment clears.'
    });
  } catch (err) {
    console.error('Bank report error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.put('/:id/confirm', authenticateToken, async (req, res) => {
  try {
    const paymentId = parseInt(req.params.id, 10);
    if (isNaN(paymentId)) {
      return res.status(400).json({ error: 'Invalid payment ID.' });
    }

    const [payment] = await pool.query('SELECT * FROM payments WHERE id = ?', [paymentId]);
    if (payment.length === 0) {
      return res.status(404).json({ error: 'Payment not found.' });
    }

    if (payment[0].status === 'completed') {
      return res.status(400).json({ error: 'Payment already confirmed.' });
    }

    await pool.query(
      'UPDATE payments SET status = ?, paid_at = NOW() WHERE id = ?',
      ['completed', paymentId]
    );

    const subId = payment[0].subscription_id;

    if (payment[0].payment_type === 'setup') {
      await pool.query('UPDATE subscriptions SET setup_paid = 1, status = ? WHERE id = ?', ['active', subId]);
    }

    await pool.query(
      'UPDATE subscriptions SET last_invoice_at = CURDATE() WHERE id = ?',
      [subId]
    );

    res.json({
      success: true,
      message: 'Payment confirmed.'
    });
  } catch (err) {
    console.error('Confirm payment error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

router.post('/crypto-confirm', authenticateToken, [
  body('subscriptionId').isInt({ min: 1 }).withMessage('Valid subscriptionId required.'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Valid amount required.'),
  body('paymentType').isIn(VALID_PAYMENT_TYPES).withMessage('paymentType must be setup or monthly.'),
  body('transactionRef').trim().isLength({ min: 1, max: 255 }).escape().withMessage('Transaction reference required.')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { subscriptionId, amount, paymentType, transactionRef } = req.body;

    const [subscription] = await pool.query('SELECT * FROM subscriptions WHERE id = ?', [subscriptionId]);
    if (subscription.length === 0) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    const expectedAmount = paymentType === 'setup'
      ? parseFloat(subscription[0].setup_fee)
      : parseFloat(subscription[0].monthly_fee);

    if (Math.abs(parseFloat(amount) - expectedAmount) > 0.01) {
      return res.status(400).json({
        error: `Amount must be exactly $${expectedAmount.toFixed(2)} for ${paymentType} payment.`
      });
    }

    if (paymentType === 'setup' && subscription[0].setup_paid) {
      return res.status(400).json({ error: 'Setup fee already paid.' });
    }

    const [result] = await pool.query(
      `INSERT INTO payments (subscription_id, amount, payment_type, method, status, transaction_ref, paid_at)
       VALUES (?, ?, ?, 'crypto', 'completed', ?, NOW())`,
      [subscriptionId, amount, paymentType, transactionRef]
    );

    if (paymentType === 'setup') {
      await pool.query('UPDATE subscriptions SET setup_paid = 1, status = ? WHERE id = ?', ['active', subscriptionId]);
    }

    await pool.query('UPDATE subscriptions SET last_invoice_at = CURDATE() WHERE id = ?', [subscriptionId]);

    res.status(201).json({
      success: true,
      paymentId: result.insertId,
      message: 'Crypto payment confirmed.'
    });
  } catch (err) {
    console.error('Crypto confirm error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
