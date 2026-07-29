const express = require('express');
const router = express.Router();
const store = require('../data/store');

function findCoupon(code) {
  return store.coupons.find((c) => c.code.toLowerCase() === String(code || '').toLowerCase());
}

function evaluateCoupon(coupon, orderTotal) {
  if (!coupon) return { valid: false, reason: 'Coupon not found' };
  if (!coupon.active) return { valid: false, reason: 'Coupon is inactive' };
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, reason: 'Coupon has expired' };
  }
  if (coupon.usageLimit !== null && coupon.timesUsed >= coupon.usageLimit) {
    return { valid: false, reason: 'Coupon usage limit reached' };
  }
  if (orderTotal !== undefined && orderTotal < coupon.minOrder) {
    return { valid: false, reason: `Order total must be at least ${coupon.minOrder}` };
  }
  const discount =
    coupon.type === 'percent'
      ? Number(((orderTotal || 0) * (coupon.value / 100)).toFixed(2))
      : coupon.value;
  return { valid: true, discount, coupon };
}

// ---------- Module 5: Coupons ----------
// POST /coupons/validate  { code, orderTotal }
router.post('/validate', (req, res) => {
  const { code, orderTotal } = req.body || {};
  if (!code) {
    return res.status(400).json({ valid: false, error: 'code is required' });
  }

  const coupon = findCoupon(code);
  const evaluation = evaluateCoupon(coupon, orderTotal !== undefined ? Number(orderTotal) : undefined);

  if (!evaluation.valid) {
    return res.status(400).json({ valid: false, error: evaluation.reason });
  }

  res.status(200).json({
    valid: true,
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    discount: evaluation.discount,
  });
});

// GET /coupons
router.get('/', (req, res) => {
  res.status(200).json(store.coupons);
});

// POST /coupons  (create/admin)
router.post('/', (req, res) => {
  const { code, type, value, minOrder = 0, expiresAt = null, usageLimit = null } = req.body || {};
  if (!code || !['percent', 'flat'].includes(type) || isNaN(Number(value))) {
    return res.status(400).json({ error: 'code, type (percent|flat), and numeric value are required' });
  }
  if (findCoupon(code)) {
    return res.status(409).json({ error: 'Coupon code already exists' });
  }
  const coupon = { code, type, value: Number(value), active: true, minOrder: Number(minOrder), expiresAt, usageLimit, timesUsed: 0 };
  store.coupons.push(coupon);
  res.status(201).json(coupon);
});

module.exports = router;
module.exports.findCoupon = findCoupon;
module.exports.evaluateCoupon = evaluateCoupon;
