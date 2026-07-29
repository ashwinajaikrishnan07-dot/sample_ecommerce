const express = require('express');
const router = express.Router();
const store = require('../data/store');
const { sessionIdFrom } = require('./cart');
const { findCoupon, evaluateCoupon } = require('./coupons');

// ---------- Module 3: Order Processing ----------
// GET /orders  (optionally filter by session via x-session-id)
router.get('/', (req, res) => {
  const sessionId = req.header('x-session-id') || req.query.sessionId;
  const results = sessionId ? store.orders.filter((o) => o.sessionId === sessionId) : store.orders;
  res.status(200).json(results);
});

// GET /orders/:id
router.get('/:id', (req, res) => {
  const order = store.orders.find((o) => o.id === Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.status(200).json(order);
});

// POST /orders  -> converts current cart into an order
// Body (optional): { couponCode }
router.post('/', async (req, res) => {
  const sessionId = sessionIdFrom(req);
  const cart = store.getOrCreateCart(sessionId);
  const { couponCode } = req.body || {};

  if (!cart.items.length) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  // Validate stock and compute totals up front.
  const lineItems = [];
  for (const item of cart.items) {
    const product = store.products.find((p) => p.id === item.productId);
    if (!product) {
      return res.status(409).json({ error: `Product ${item.productId} no longer exists` });
    }
    if (product.stock < item.quantity) {
      return res.status(409).json({ error: `Insufficient stock for ${product.name}` });
    }
    lineItems.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      quantity: item.quantity,
      subtotal: Number((product.price * item.quantity).toFixed(2)),
    });
  }
  const subtotal = Number(lineItems.reduce((sum, i) => sum + i.subtotal, 0).toFixed(2));

  let discount = 0;
  let appliedCoupon = null;
  if (couponCode) {
    const coupon = findCoupon(couponCode);
    const evaluation = evaluateCoupon(coupon, subtotal);
    if (!evaluation.valid) {
      return res.status(400).json({ error: evaluation.reason });
    }
    discount = evaluation.discount;
    appliedCoupon = coupon;
  }

  // Decrement stock atomically per product (serialized via lock) to stay
  // consistent under concurrent checkouts.
  try {
    for (const item of lineItems) {
      await store.withLock(`product:${item.productId}`, async () => {
        const product = store.products.find((p) => p.id === item.productId);
        if (!product || product.stock < item.quantity) {
          const err = new Error(`Insufficient stock for product ${item.productId}`);
          err.status = 409;
          throw err;
        }
        product.stock -= item.quantity;
      });
    }
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }

  if (appliedCoupon) appliedCoupon.timesUsed += 1;

  const order = {
    id: store.getNextOrderId(),
    sessionId,
    items: lineItems,
    subtotal,
    discount,
    total: Number((subtotal - discount).toFixed(2)),
    couponCode: appliedCoupon ? appliedCoupon.code : null,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  store.orders.push(order);

  // Clear the cart now that it has become an order.
  cart.items = [];

  res.status(201).json(order);
});

// PATCH /orders/:id/status  { status }
const VALID_STATUSES = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
router.patch('/:id/status', (req, res) => {
  const order = store.orders.find((o) => o.id === Number(req.params.id));
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const { status } = req.body || {};
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of ${VALID_STATUSES.join(', ')}` });
  }
  order.status = status;
  res.status(200).json(order);
});

module.exports = router;
